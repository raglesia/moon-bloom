"""Disposable validator. Stdin ZIP, stdout JSON. No writes or imported project code."""
import base64, io, json, os, re, stat, struct, sys, time, zipfile, zlib, unicodedata, hashlib

def require(ok, reason="Invalid ZIP structure. Export a new ZIP."):
    if not ok:
        raise ValueError(reason)

def isolate():
    if os.name == "nt":
        import ctypes as c
        from ctypes import wintypes as w
        kernel = c.WinDLL("kernel32")
        kernel.CreateJobObjectW.restype = w.HANDLE
        job = kernel.CreateJobObjectW(None, None)
        # JOBOBJECT_EXTENDED_LIMIT_INFORMATION, Windows x64
        require(c.sizeof(c.c_void_p) == 8 and job)
        info = c.create_string_buffer(144)
        struct.pack_into("<q", info, 0, 8 * 10000000)
        struct.pack_into("<I", info, 16, 0x102)
        struct.pack_into("<Q", info, 112, 512 * 1024**2)
        require(kernel.SetInformationJobObject(w.HANDLE(job), 9, info, len(info)))
        require(kernel.AssignProcessToJobObject(w.HANDLE(job), w.HANDLE(-1)))
    else:
        import resource
        resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024**2,) * 2)
        resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
    import encodings.cp437
    def deny(event, args):
        if event.startswith(("socket.", "subprocess.", "os.system", "os.exec", "os.spawn")):
            raise PermissionError()
    sys.addaudithook(deny)

M = 1024**2
types = dict(html="text/html", css="text/css", js="text/javascript", mjs="text/javascript",
             json="application/json", png="image/png", jpg="image/jpeg", jpeg="image/jpeg",
             webp="image/webp", gif="image/gif", ico="image/x-icon", woff="font/woff", woff2="font/woff2",
             mp3="audio/mpeg", ogg="audio/ogg", mp4="video/mp4", webm="video/webm")
magic = {"png":b"\x89PNG\r\n\x1a\n","jpg":b"\xff\xd8\xff","jpeg":b"\xff\xd8\xff","gif":b"GIF8","ico":b"\0\0\1\0",
         "woff":b"wOFF","woff2":b"wOF2","ogg":b"OggS","webm":b"\x1aE\xdf\xa3"}
checks = [
 (r"""(?:src|href|url\()\s*=?\s*['"]?/[^/]""","Root paths fail. Set a relative build base."),
 (r"https?://|['\"]//","Bundle external scripts, images and fonts locally."),
 (r"fetch\s*\(|XMLHttpRequest|WebSocket|/api/","Remote requests are blocked. Embed JSON at build time."),
 (r"serviceWorker|new Worker","Remove service workers and workers."),
 (r"localStorage|sessionStorage|indexedDB|document.cookie","Persistent storage is unavailable."),
 (r"process.env|import.meta.env","Remove runtime environment variables."),
 (r"geolocation|getUserMedia|clipboard|requestPermission","Device permissions are blocked."),
 (r"""type\s*=\s*['"]module|import\s*\(""","Use relative module paths. Bare imports need bundling.")]
def validate(name, data, warnings):
    ext = name.rsplit(".",1)[-1].lower()
    require(ext in types, "Unsupported file. Remove SVG, archives, server files and source maps.")
    require(not data.startswith((b"PK\x03\x04", b"MZ", b"\x7fELF", b"\x1f\x8b", b"7z\xbc\xaf", b"Rar!")), "Nested archive or executable.")
    if ext in magic:
        require(data.startswith(magic[ext]), "Asset does not match its file type.")
    elif ext == "webp":
        require(data.startswith(b"RIFF") and data[8:12]==b"WEBP")
    elif ext == "mp4":
        require(data[4:8]==b"ftyp")
    elif ext == "mp3":
        require(data.startswith(b"ID3") or len(data)>1 and data[0]==255 and data[1]&224==224)
    else:
        text = data.decode("utf-8")
        require("\0" not in text and "<?php" not in text, "Expected static UTF-8 files.")
        if ext=="json":
            json.loads(text)
        if ext=="html":
            require(re.search(r"<(?:!doctype|html|head|title|body|main|div|p|h1|script)\b",text,re.I), "Provide a complete HTML page.")
        for pattern, warning in checks:
            if re.search(pattern,text,re.I):
                warnings.add(warning)
    return types[ext]

def inspect(raw, limits):
    compressed, expanded, single, count, depth, ratio = limits
    require(22<=len(raw)<=compressed, "Compressed size limit exceeded.")
    signature,disk,central,local,n,size,offset,comment=struct.unpack("<4s4H2IH",raw[-22:])
    require(signature==b"PK\x05\x06" and not (disk or central or comment) and local==n and offset+size==len(raw)-22)
    require(0<n<=count, "Too many files or empty archive.")
    cursor=offset
    for _ in range(n):
        require(raw[cursor:cursor+4]==b"PK\x01\x02")
        length,extra,note,volume=struct.unpack_from("<4H",raw,cursor+28)
        require(0<length<=512 and not volume and extra<=2048 and note<=512)
        cursor+=46+length+extra+note
    require(cursor==len(raw)-22)
    files=[]; warnings=set(); seen=set(); leaves=set(); dirs=set()
    total=actual=last=0
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(len(z.filelist)==n)
        for item in sorted(z.infolist(),key=lambda f:f.header_offset):
            path=item.orig_filename
            require(item.header_offset==last and path==item.filename and item.flag_bits & ~0x80e == 0 and item.compress_type in (0,8), "Unsupported flags, encryption or compression.")
            mode=stat.S_IFMT(item.external_attr>>16)
            require(mode in (0,stat.S_IFDIR if item.is_dir() else stat.S_IFREG) and not item.external_attr&0x448, "Links and special files are not allowed.")
            parts=path.removesuffix("/").split("/")
            require(len(parts)<=depth and len(path)<=240 and unicodedata.normalize("NFC",path)==path,"Check directory depth and Unicode normalization.")
            for part in parts:
                require(re.fullmatch(r"[\w-][\w .-]*",part) and not part.endswith((" ",".")) and part.split('.')[0].lower() not in {"con","nul","aux","prn","package","package-lock","node_modules","server","middleware","functions","api","procfile","dockerfile"}, "Unsafe path or project source. ZIP only static output.")
            norm="/".join(parts).casefold()
            require(norm not in seen and (item.is_dir() or norm not in dirs),"Duplicate or ambiguous paths.")
            seen.add(norm)
            for i in range(1,len(parts)):
                parent="/".join(parts[:i]).casefold()
                require(parent not in leaves,"Conflicting paths.")
                dirs.add(parent)
            if not item.is_dir(): leaves.add(norm)
            _,_,flags,method,_,_,crc,csize,usize,nlen,extra=struct.unpack_from("<4s5H3I2H",raw,last)
            require(raw[last:last+4]==b"PK\x03\x04" and flags==item.flag_bits and method==item.compress_type and extra<=2048)
            require(raw[last+30:last+30+nlen].decode("utf8" if flags&2048 else "cp437")==path)
            start=last+30+nlen+extra
            last=start+item.compress_size
            if flags&8:
                if raw[last:last+4]==b"PK\x07\x08": last+=4
                crc,csize,usize=struct.unpack_from("<3I",raw,last)
                last+=12
            require(last<=offset and (crc,csize,usize)==(item.CRC,item.compress_size,item.file_size))
            total+=usize
            require(usize<=single and total<=expanded and usize<=max(1,csize)*ratio and total<=len(raw)*ratio,"Size or expansion ratio exceeds limits.")
            buf=bytearray()
            stream=zlib.decompressobj(-15) if method==8 else None
            for j in range(start,start+csize,65536):
                chunk=raw[j:min(j+65536,start+csize)]
                chunk=stream.decompress(chunk,usize-len(buf)+1) if stream else chunk
                actual+=len(chunk)
                require(len(buf)+len(chunk)<=usize and actual<=expanded and actual<=len(raw)*ratio,"Expanded size mismatch.")
                buf.extend(chunk)
            require((not stream or stream.eof and not stream.unused_data) and len(buf)==usize and zlib.crc32(buf)==crc)
            if item.is_dir():
                require(not usize)
                continue
            files.append((path,bytes(buf)))
    require(last==offset and files)
    root=files[0][0].split("/")[0]+"/"
    if all(p.startswith(root) for p,_ in files):
        files=[(p[len(root):],data) for p,data in files]
    require(any(p=="index.html" for p,_ in files),"Place index.html at the root of your ZIP.")
    title=""; manifest=[]
    for name,data in files:
        mime=validate(name,data,warnings)
        if name=="index.html":
            match=re.search(r"<title[^>]*>([^<]{1,120})</title>",data.decode("utf8"),re.I)
            if match: title=match[1].strip()
        manifest.append(dict(path=name,mime=mime,size=len(data),sha256=hashlib.sha256(data).hexdigest(),content=base64.b64encode(data).decode("ascii")))
    return dict(files=manifest,size=actual,title=title,warnings=sorted(warnings))

if __name__=="__main__":
    try:
        isolate()
        limits=[min(x,int(y)) for x,y in zip([20*M,80*M,10*M,500,12,50],sys.argv[1:],strict=True)]
        result=inspect(sys.stdin.buffer.read(limits[0]+1),limits)
        for piece in json.JSONEncoder(ensure_ascii=True).iterencode(result):
            sys.stdout.write(piece)
    except Exception as e:
        print(json.dumps({"error":str(e) if type(e)==ValueError else "Invalid or unsupported ZIP. Export the finished static site."}))
