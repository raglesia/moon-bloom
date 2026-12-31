import sharp from "sharp";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, Problem } from "./media";
import { preview } from "./core";
const run = promisify(execFile);
export async function processFile(original: Buffer, mime: string) {
  if (!mime.startsWith("video/")) {
    try {
      const source = sharp(original, {
        limitInputPixels: 40000000,
        failOn: "warning",
      }).autoOrient();
      const info = await source.metadata();
      check(
        "image/" + info.format === mime &&
          (info.pages ?? 1) === 1 &&
          Math.max(info.width, info.height) <= 15000,
      );
      const render = (size: number) =>
        source
          .clone()
          .resize(size, size, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 82 })
          .timeout({ seconds: 15 })
          .toBuffer();
      return {
        original,
        thumb: await render(480),
        display: await render(2048),
        format: "image/webp",
        duration: null,
      };
    } catch {
      throw new Problem(
        "Invalid or oversized photo. Export a still JPEG, PNG or WebP under 40 megapixels.",
      );
    }
  }
  const bin = (name: string) =>
    process.env[name.toUpperCase() + "_PATH"] ||
    (preview() && process.platform === "win32"
      ? join(process.cwd(), "node_modules", name + ".exe")
      : "");
  const probe = bin("ffprobe"),
    ff = bin("ffmpeg");
  try {
    await access(probe);
    await access(ff);
  } catch {
    throw new Problem(
      "Video processing unavailable. Configure FFmpeg and FFprobe.",
    );
  }
  const dir = await mkdtemp(join(tmpdir(), "bloom-"));
  try {
    const web = mime === "video/webm",
      src = join(dir, "input"),
      out = join(dir, web ? "out.webm" : "out.mp4"),
      poster = join(dir, "poster.jpg");
    await writeFile(src, original, { mode: 0o600 });
    const flags = [
      "-v",
      "error",
      "-protocol_whitelist",
      "file",
      "-format_whitelist",
      "mov,matroska,webm",
      "-max_alloc",
      "134217728",
    ];
    const options = {
      env: { NODE_ENV: process.env.NODE_ENV, SystemRoot: process.env.SystemRoot },
      windowsHide: true,
      timeout: 45000,
      maxBuffer: 65536,
    };
    const { stdout } = await run(
      probe,
      [...flags, "-show_format", "-show_streams", "-of", "json", src],
      options,
    );
    const { format, streams } = JSON.parse(stdout);
    const v = streams.find(
        (x: { codec_type: string }) => x.codec_type === "video",
      ),
      a = streams.find((x: { codec_type: string }) => x.codec_type === "audio");
    check(streams.length === (a ? 2 : 1));
    check(
      streams.length <= 2 &&
        v.codec_type === "video" &&
        v.width * v.height <= 9000000 &&
        v.width <= 4096 &&
        v.height <= 4096 &&
        v.pix_fmt === "yuv420p" &&
        +format.duration > 0 &&
        +format.duration <= 7200,
    );
    check(
      web
        ? format.format_name.includes("webm") &&
            ["vp8", "vp9"].includes(v.codec_name) &&
            (!a || a.codec_name === "opus")
        : format.format_name.includes("mov") &&
            v.codec_name === "h264" &&
            (!a || a.codec_name === "aac"),
    );
    await run(
      ff,
      [
        ...flags,
        "-xerror",
        "-threads",
        "2",
        "-i",
        src,
        "-map_metadata",
        "-1",
        "-c",
        "copy",
        ...(web ? [] : ["-movflags", "+faststart"]),
        out,
        "-frames:v",
        "1",
        "-vf",
        "scale=480:480:force_original_aspect_ratio=decrease",
        "-threads",
        "2",
        poster,
      ],
      options,
    );
    return {
      original,
      thumb: await readFile(poster),
      display: await readFile(out),
      format: web ? "video/webm" : "video/mp4",
      duration: +format.duration,
    };
  } catch {
    throw new Problem(
      "Video processing failed. Use H.264/AAC MP4 or MOV, or VP8/VP9 WebM with Opus, up to 4K and two hours.",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
