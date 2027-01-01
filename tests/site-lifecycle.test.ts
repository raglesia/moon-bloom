import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import {
  activate,
  report,
  remove,
  ready,
  uploadSite,
} from "../lib/website-server";
vi.mock("server-only", () => ({}));
test("private reservations recover, finalize once and protect active copies", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("CHAPTER_PREVIEW", "1");
  vi.stubEnv("GIFT_SITE_HOSTING", "local");
  const key = crypto.randomUUID(),
    gift = crypto.randomUUID(),
    version = crypto.randomUUID();
  const zip = readFileSync("fixtures/a-little-garden.zip");
  const put = (id: string, n = zip.length) =>
    uploadSite(
      key,
      gift,
      id,
      "garden.zip",
      "",
      new Request("http://localhost", {
        method: "POST",
        headers: { "content-length": String(n) },
        body: zip,
      }),
    );
  try {
    await expect(put(version, zip.length + 1)).rejects.toThrow();
    expect(report(key).pending).toBe(0);
    const uploading = put(version);
    expect(report(key).pending).toBe(zip.length);
    await expect(put(crypto.randomUUID())).rejects.toThrow(/processing/);
    await uploading;
    expect((await put(version)).versions).toHaveLength(1);
    expect(() => ready("other", gift, version)).toThrow();
    expect(() => ready(key, crypto.randomUUID(), version)).toThrow();
    activate(key, gift, version);
    expect(() => remove(key, gift, version)).toThrow();
    const replacement = crypto.randomUUID();
    await put(replacement);
    expect(ready(key, gift, version).info.active).toBe(true);
    activate(key, gift, replacement);
    activate(key, gift, version);
    expect(ready(key, gift, replacement).info.active).toBe(false);
    remove(key, gift, replacement);
    activate(key, gift, undefined, true);
    expect(report(key).used).toBe(0);
  } finally {
    vi.unstubAllEnvs();
  }
}, 20000);
