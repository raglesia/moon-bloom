import { expect, test, vi } from "vitest";
import { checkProcessor } from "../lib/media-upload";

vi.mock("server-only", () => ({}));
test("Vercel refuses video processing before reservation and allows photos", () => {
  vi.stubEnv("VERCEL", "1");
  try {
    expect(() => checkProcessor("video/mp4")).toThrow(/unavailable/);
    expect(() => checkProcessor("image/jpeg")).not.toThrow();
  } finally {
    vi.unstubAllEnvs();
  }
});
