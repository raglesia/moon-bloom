import { test, expect } from "vitest";
import { duration, localDate, profile, note, preview } from "../lib/core";
test("elapsed days and same day milestones", () => {
  expect(duration("2026-11-18", "2026-11-18")).toMatchObject({
    total: 0,
    monthly: { left: 30 },
    annual: { left: 365 },
  });
  expect(duration("2026-11-18", "2027-11-18")).toMatchObject({
    years: 1,
    months: 0,
    days: 0,
    monthly: { left: 0 },
    annual: { left: 0 },
  });
  expect(duration("2026-11-18", "2027-12-21")).toMatchObject({
    years: 1,
    months: 1,
    days: 3,
  });
});
test("clamp and restore original day", () => {
  expect(duration("2024-01-31", "2024-02-29").monthly.left).toBe(0);
  expect(duration("2024-01-31", "2024-03-01").monthly.date).toBe("2024-03-31");
  expect(duration("2024-02-29", "2025-02-28").annual.left).toBe(0);
  expect(duration("2024-02-29", "2028-02-28").annual.left).toBe(1);
});
test("local midnight", () =>
  expect(localDate(new Date("2026-11-17T16:00:00Z"), "Asia/Manila")).toEqual({
    day: "2026-11-18",
    hour: 0,
  }));
test("validation", () => {
  const data = { display_name: " Mia ", nickname: "", bio: "" };
  expect(profile.parse(data).display_name).toBe("Mia");
  expect(profile.safeParse({ ...data, display_name: " " }).success).toBe(false);
  expect(profile.safeParse({ ...data, bio: "a".repeat(301) }).success).toBe(
    false,
  );
  expect(note.safeParse(" ").success).toBe(false);
  expect(note.safeParse("n".repeat(501)).success).toBe(false);
});
test("fail closed", () => {
  expect(preview("production", "1")).toBe(false);
  expect(preview("development", "1")).toBe(true);
});
