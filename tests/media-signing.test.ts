import { test, vi, expect } from "vitest";
import { storage } from "../lib/media-storage";
vi.mock("server-only", () => ({}));
test("offline R2 signing binds quarantine PUT headers and lifetime", async () => {
  vi.stubEnv("R2_BUCKET_NAME", "fictional");
  vi.stubEnv("R2_ACCOUNT_ID", "0".repeat(32));
  vi.stubEnv("R2_ENDPOINT", "");
  vi.stubEnv("R2_ACCESS_KEY_ID", "");
  expect(() => storage()).toThrow();
  vi.stubEnv("R2_ACCESS_KEY_ID", "fiction");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", crypto.randomUUID());
  try {
    const id = crypto.randomUUID();
    const url = new URL(await storage().authorize(id, 100, "image/png"));
    expect(url.pathname).toBe("/quarantine/" + id + "/pending");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe(
      "content-length;content-type;host",
    );
  } finally {
    vi.unstubAllEnvs();
  }
});
