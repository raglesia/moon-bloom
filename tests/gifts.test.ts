import { test, expect } from "vitest";
import { approved } from "../lib/destination";
import { utcTime, wallTime } from "../lib/gifts";
test("only exact approved public HTTPS hostnames", () => {
  const allow =
    "hello.vercel.app,*.vercel.app,127.0.0.1,localhost,work.local,10.0.0.1";
  expect(approved("https://HELLO.vercel.app:443/story", allow)).toBe(
    "https://hello.vercel.app/story",
  );
  for (const raw of [
    "https://hello.vercel.app:80",
    "http://hello.vercel.app",
    "javascript:alert(1)",
    "https://evil.vercel.app",
    "https://hello.vercel.app.evil.com",
    "https://user@hello.vercel.app",
    "https://@hello.vercel.app",
    "https://localhost",
    "https://work.local",
    "https://10.0.0.1",
    "https://127.1",
    "https://[::1]",
    "https://0x7f000001",
    "https://hello.vercel.app\\@evil.org",
  ])
    expect(approved(raw, allow)).toBeNull();
  expect(approved("https://hello.vercel.app", "")).toBeNull();
});
test("relationship timezone midnight, gaps and folds", () => {
  const local = "2027-01-01T00:00";
  expect(utcTime(local, "Asia/Manila")).toBe("2026-12-31T16:00:00.000Z");
  expect(wallTime("2026-12-31T16:00:00Z", "Asia/Manila")).toBe(local);
  expect(utcTime("2026-03-08T02:30", "America/New_York")).toBeNull();
  expect(utcTime("2026-11-01T01:30", "America/New_York")).toBeNull();
});
