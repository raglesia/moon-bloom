import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
if (
  process.platform === "win32" &&
  !existsSync("node_modules/ffmpeg.exe") &&
  existsSync(
    "node_modules/@deepailab/ffmpeg-win32-x64/ffmpeg-9.1.0-win32-x64.tar.zst",
  )
)
  execFileSync("tar", [
    "-xf",
    "node_modules/@deepailab/ffmpeg-win32-x64/ffmpeg-9.1.0-win32-x64.tar.zst",
    "-C",
    "node_modules",
    "ffmpeg.exe",
    "ffprobe.exe",
  ]);
spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3188"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      GIFT_SITE_HOSTING: "local",
      CHAPTER_PREVIEW: "1",
      MEDIA_DATABASE_URL: "",
      MEDIA_DATABASE_CA_PEM: "",
      R2_ACCESS_KEY_ID: "",
      R2_SECRET_ACCESS_KEY: "",
      MEDIA_CLEANUP_SECRET: "",
      SUPABASE_URL: "",
      SUPABASE_PUBLISHABLE_KEY: "",
    },
  },
).on("exit", (code) => process.exit(code ?? 1));
