import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3188",
    channel:
      process.env.PW_CHANNEL ||
      (process.platform === "win32" ? "msedge" : undefined),
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run preview",
    url: "http://127.0.0.1:3188/login",
    reuseExistingServer: true,
    timeout: 120000,
  },
});
