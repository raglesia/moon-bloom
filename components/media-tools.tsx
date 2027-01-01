"use client";
/* eslint-disable @next/next/no-img-element */
import {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import Link from "next/link";
import { ImagePlus, Camera } from "lucide-react";
import { types, type Library, type Album } from "@/lib/media";
export const src = (id: string, kind = "thumb") =>
  "/api/media?id=" + id + "&kind=" + kind;
export async function api<T = Record<string, string>>(
  op: string,
  data: object = {},
): Promise<T> {
  const r = await fetch("/api/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...data }),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Try again.");
  return result;
}
type Usage = {
  quota: number;
  total: number;
  photos: number;
  videos: number;
  trash: number;
  pending: number;
  image: number;
  video: number;
  batch: number;
  parallel: number;
};
const mb = (n: number) =>
  (n / 1e6).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " MB";
export function Storage() {
  const [u, set] = useState<Usage | null>();
  useEffect(() => {
    api<Usage>("usage")
      .then(set)
      .catch(() => set(null));
  }, []);
  return (
    <div className="vault">
      <h2>Storage</h2>
      {u ? (
        <>
          <p>
            {mb(u.total)} used or reserved of {mb(u.quota)} ·{" "}
            {mb(u.quota - u.total)} left
          </p>
          <progress aria-label="Storage used" max={u.quota} value={u.total} />
          {u.total >= u.quota * 0.85 && (
            <strong>Almost full. Review Recently Deleted.</strong>
          )}
          <p>
            Photos {mb(u.photos)} · Videos {mb(u.videos)} · Pending{" "}
            {mb(u.pending)}
          </p>
          <p>
            Includes {mb(u.trash)} in Recently Deleted. App quota is separate
            from storage billing.
          </p>
        </>
      ) : (
        <p>{u === null ? "Storage unavailable." : "Checking storage…"}</p>
      )}
    </div>
  );
}
export async function send(
  file: File,
  meta: object,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const { id, url } = await api("init", {
    ...meta,
    size: file.size,
    mime: file.type,
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.setRequestHeader("Content-Type", file.type);
      xhr.upload.onprogress = (e) =>
        progress(Math.min(95, Math.floor((e.loaded / file.size) * 95)));
      xhr.onerror = () => reject(Error("Upload failed. Check connection."));
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : xhr.onerror?.(new ProgressEvent("error"));
      xhr.onabort = () => reject(Error("Cancelled"));
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
      signal.throwIfAborted();
      xhr.send(file);
    });
    signal.throwIfAborted();
    progress(96);
    await api("finish", { id });
    progress(100);
    return id;
  } catch (e) {
    await api("cancel", { id }).catch(() => {});
    throw e;
  }
}
type Entry = {
  key: string;
  file: File;
  url: string;
  progress: number;
  status: string;
  controller?: AbortController;
};
export function Upload({ albums, album }: { albums: Album[]; album?: string }) {
  const [files, set] = useState<Entry[]>([]),
    [msg, say] = useState(""),
    [busy, run] = useState(false),
    [u, config] = useState<Usage>();
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    api<Usage>("usage")
      .then(config)
      .catch(() => say("Storage unavailable."));
    return () => all.forEach((v) => URL.revokeObjectURL(v));
  }, []);
  function add(list: FileList | null) {
    if (!list || busy || !u) return;
    say("");
    const next = [...files];
    for (const file of list) {
      if (next.length >= u.batch) {
        say("Choose up to " + u.batch + " files.");
        break;
      }
      if (
        !types.some((t) => t === file.type) ||
        file.size > (file.type.startsWith("video") ? u.video : u.image) ||
        !file.size
      ) {
        say(
          "Unsupported or oversized file. Export HEIC as JPEG and check limits.",
        );
        continue;
      }
      if (
        next.some((f) => f.file.name === file.name && f.file.size === file.size)
      ) {
        say("Possible duplicate skipped.");
        continue;
      }
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      next.push({
        file,
        key: crypto.randomUUID(),
        progress: 0,
        status: "Ready",
        url,
      });
    }
    set(next);
  }
  const update = (f: Entry, v: Partial<Entry>) =>
    set((old) => old.map((o) => (o.key === f.key ? { ...o, ...v } : o)));
  async function publish(only?: string) {
    if (!u) return;
    run(true);
    const queue = files
      .filter((f) => f.progress < 100 && (!only || f.key === only))
      .map((f) => ({
        f,
        meta: Object.fromEntries(
          [
            ...new FormData(document.getElementById(f.key) as HTMLFormElement),
          ].filter(([, v]) => v),
        ),
      }));
    async function worker() {
      while (queue.length) {
        const { f, meta } = queue.shift()!,
          controller = new AbortController();
        update(f, { status: "Uploading", controller, progress: 0 });

        try {
          await send(
            f.file,
            { ...meta, favorite: !!meta.favorite },
            controller.signal,
            (n) =>
              update(f, {
                progress: n,
                status:
                  n === 100
                    ? "Published"
                    : n === 96
                      ? "Processing"
                      : "Uploading",
              }),
          );
        } catch (e) {
          update(f, {
            status: controller.signal.aborted
              ? "Cancelled"
              : (e as Error).message,
            progress: 0,
          });
        } finally {
          update(f, { controller: undefined });
        }
      }
    }
    await Promise.all(Array.from({ length: u.parallel }, worker));
    run(false);
  }
  return (
    <div className="library">
      <Link href={album ? "/memories/albums/" + album : "/memories"}>
        ‹ Back to memories
      </Link>
      <h1>Upload Memories</h1>
      <div
        className="dropzone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        <ImagePlus />
        <h2>Drop your moments here</h2>
        <p>
          JPEG, PNG, WebP · {u && mb(u.image)}
          <br />
          MP4, MOV, WebM · {u && mb(u.video)}
        </p>
        <div className="tools">
          {["Choose files", "Camera"].map((label, i) => (
            <label key={label} className="pill">
              {i === 1 ? <Camera /> : <ImagePlus />}
              {label}
              <input
                aria-label={label}
                disabled={busy || !u}
                type="file"
                capture={i ? "environment" : undefined}
                multiple={!i}
                accept={types.join(",")}
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          ))}
        </div>
      </div>
      <p role="status">{msg}</p>
      {!!files.length && (
        <>
          <div className="tools">
            <progress
              aria-label="Overall upload"
              value={files.reduce((n, f) => n + f.progress, 0)}
              max={files.length * 100}
            />
            <button
              className="pill"
              disabled={busy || files.every((f) => f.progress === 100)}
              onClick={() => publish()}
            >
              Publish memories
            </button>
          </div>
          {files.map((f) => (
            <div className="queue" key={f.key}>
              <div>
                {f.file.type.startsWith("video") ? (
                  <video controls src={f.url} />
                ) : (
                  <img alt="Preview" src={f.url} />
                )}
                <strong>{f.file.name}</strong>
                <progress
                  aria-label={f.file.name}
                  value={f.progress}
                  max={100}
                />
                <p role="status">{f.status}</p>
                {f.controller && f.progress < 96 ? (
                  <button onClick={() => f.controller?.abort()}>Cancel</button>
                ) : (
                  !busy &&
                  f.progress < 100 && (
                    <>
                      <button
                        onClick={() => {
                          URL.revokeObjectURL(f.url);
                          set(files.filter((o) => o !== f));
                        }}
                      >
                        Remove
                      </button>
                      {f.status !== "Ready" && (
                        <button onClick={() => publish(f.key)}>Retry</button>
                      )}
                    </>
                  )
                )}
              </div>
              <form id={f.key} onSubmit={(e) => e.preventDefault()}>
                <fieldset disabled={busy || f.progress === 100}>
                  <label>
                    Caption
                    <input name="caption" maxLength={500} />
                  </label>
                  <label>
                    Date taken
                    <input name="taken" type="date" />
                  </label>
                  <label>
                    Location
                    <input name="location" maxLength={120} />
                  </label>
                  <label>
                    Image description
                    <input name="alt" maxLength={300} />
                  </label>
                  <label>
                    Album
                    <select name="album" defaultValue={album}>
                      <option value="">No album</option>
                      {albums.map((a) => (
                        <option value={a.id} key={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <input type="checkbox" name="favorite" /> Favorite
                  </label>
                </fieldset>
              </form>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
type Faces = { id: string; mine: boolean }[];
const FacesContext = createContext<Faces>([]);
export function FacesProvider({ children }: { children: ReactNode }) {
  const [faces, set] = useState<Faces>([]);
  useEffect(() => {
    function refresh() {
      api<Faces>("avatar")
        .then(set)
        .catch(() => {});
    }
    refresh();
    window.addEventListener("portrait", refresh);
    return () => window.removeEventListener("portrait", refresh);
  }, []);
  return (
    <FacesContext.Provider value={faces}>{children}</FacesContext.Provider>
  );
}
export function Face({
  mine = true,
  initial = "",
}: {
  mine?: boolean;
  initial?: string;
}) {
  const face = useContext(FacesContext).find((f) => f.mine === mine);
  return face ? (
    <img className="portrait" alt="" src={src(face.id)} />
  ) : (
    initial
  );
}
export function Picture({ gift }: { gift?: string }) {
  const [file, set] = useState<File>(),
    [url, show] = useState(""),
    [asset, pick] = useState(""),
    [zoom, scale] = useState(1),
    [msg, say] = useState(""),
    [busy, run] = useState(false),
    [photos, list] = useState<Library>();
  const image = useRef<HTMLImageElement>(null);
  useEffect(
    () => () => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function save(remove = false) {
    run(true);
    say("");
    try {
      let id = asset;
      if (file && !remove) {
        let photo = file;
        if (!gift) {
          const img = image.current!,
            canvas = document.createElement("canvas");
          canvas.width = canvas.height = 640;
          const w = img.naturalWidth,
            h = img.naturalHeight,
            s = Math.min(w, h) / zoom;
          canvas
            .getContext("2d")!
            .drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 640, 640);
          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.92),
          );
          if (!img.complete || !w || !h || !blob)
            throw Error("Choose a supported photo.");
          photo = new File([blob], "portrait.jpg", { type: "image/jpeg" });
        }
        id = await send(
          photo,
          { purpose: gift ? "cover" : "avatar" },
          new AbortController().signal,
          () => {},
        );
      }
      if (gift) await api("link", { id: gift, asset: remove ? undefined : id });
      else if (remove) await api("clear");
      set(undefined);
      pick("");
      show("");
      say("Saved.");
      window.dispatchEvent(new Event(gift ? "cover" : "portrait"));
    } catch (e) {
      say((e as Error).message);
    } finally {
      run(false);
    }
  }
  return (
    <details className="picture">
      <summary>{gift ? "Customize cover" : "Change profile picture"}</summary>
      <input
        type="file"
        aria-label={gift ? "Cover photo" : "Profile photo"}
        accept="image/jpeg,image/webp,image/png"
        onChange={(e) => {
          pick("");
          const f = e.target.files?.[0];
          if (
            f &&
            (!["image/png", "image/webp", "image/jpeg"].includes(f.type) ||
              f.size > 25000000)
          ) {
            say("Choose JPEG, WebP or PNG up to 25 MB.");
            return;
          }
          set(f);
          show(f ? URL.createObjectURL(f) : "");
        }}
      />
      {gift && (
        <>
          <button
            type="button"
            onClick={() =>
              api<Library>("list", { tab: "Photos", cursor: photos?.cursor })
                .then(list)
                .catch(() => say("Photos unavailable."))
            }
          >
            {photos?.cursor ? "Next photos" : "Choose shared photo"}
          </button>
          <div className="mini">
            {photos?.items.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  set(undefined);
                  pick(p.id);
                  show(src(p.id));
                }}
              >
                <img alt={p.caption || "Choose photo"} src={src(p.id)} />
              </button>
            ))}
          </div>
        </>
      )}
      {url && (
        <>
          <div className="crop">
            <img
              ref={image}
              alt="Preview"
              src={url}
              style={{ transform: "scale(" + zoom + ")" }}
            />
          </div>
          {!gift && (
            <label>
              Crop zoom
              <input
                type="range"
                min={1}
                max={3}
                step=".05"
                value={zoom}
                onChange={(e) => scale(+e.target.value)}
              />
            </label>
          )}
          <button disabled={busy} type="button" onClick={() => save()}>
            Save picture
          </button>
        </>
      )}
      <button type="button" disabled={busy} onClick={() => save(true)}>
        {gift ? "Use illustration" : "Remove picture"}
      </button>
      <p role="status">{busy ? "Processing…" : msg}</p>
    </details>
  );
}
export function GiftCover({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const [pic, set] = useState("");
  useEffect(() => {
    function refresh() {
      api("cover", { id })
        .then((r) => set(r.asset || ""))
        .catch(() => set(""));
    }
    refresh();
    window.addEventListener("cover", refresh);
    return () => window.removeEventListener("cover", refresh);
  }, [id]);
  return pic ? (
    <img
      className="private-cover"
      src={src(pic, "display") + "&gift=" + id}
      onError={() => set("")}
      alt="Gift cover"
    />
  ) : (
    children
  );
}
