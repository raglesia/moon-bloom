import { spawn } from "node:child_process";
spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", "3188"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      CHAPTER_PREVIEW: "1",
      SUPABASE_URL: "",
      SUPABASE_PUBLISHABLE_KEY: "",
    },
  },
).on("exit", (code) => process.exit(code ?? 1));
