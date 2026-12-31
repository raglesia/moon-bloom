import { test, expect, type Page } from "@playwright/test";
import { wallTime } from "../lib/gifts";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true });
async function enter(page: Page) {
  await page.goto("/login");
  await button(page, "Explore fictional preview").click();
  await expect(link(page, "View All Gifts")).toBeVisible({ timeout: 15000 });
}
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("main")!.scrollWidth <=
          document.querySelector("main")!.clientWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path:
      (name.startsWith("width") ? "test-results/" : "docs/screens/") +
      name +
      ".png",
    fullPage: true,
    caret: "initial",
  });
}
test("gift shelf, hidden privacy, countdown and opening", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await enter(page);
  await expect(
    page.getByText("You have a little surprise waiting for you."),
  ).toBeVisible();
  await capture(page, "gift-dashboard");
  const snapshot = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" && new URL(r.url()).pathname === "/gifts",
  );
  await link(page, "View All Gifts").click();
  const body = await (await snapshot).text();
  expect(body).toContain("A sky full of wishes");
  expect(body).not.toMatch(
    /A picnic by the sea|Pack a picnic basket|A secret getaway|Meet me at sunrise/,
  );
  await expect(
    page.getByRole("heading", { name: "Made with love" }),
  ).toBeVisible();
  await expect(page.getByText("Our first monthsary")).toBeVisible();
  await expect(page.getByText("A secret getaway")).toHaveCount(0);
  await expect(page.getByText("A picnic by the sea")).toHaveCount(0);
  await capture(page, "gift-collection");
  await page.getByLabel("Search by gift title").fill("picnic");
  await expect(page.getByText("No gifts here yet")).toBeVisible();
  await page.getByLabel("Search by gift title").clear();
  await button(page, "Upcoming").click();
  await link(page, "View countdown").click();
  await expect(page.getByText("A wrapped surprise")).toBeVisible();
  const before = await page.locator("time").innerText();
  await expect(page.locator("time")).not.toHaveText(before);
  await capture(page, "gift-countdown");
  const blocked = await page.request.get(
    page.url().replace("/gifts/", "/visit/"),
    { maxRedirects: 0 },
  );
  expect(blocked.status()).toBe(404);
  await link(page, "All Gifts").click();
  await link(page, "Open Gift").click();
  await expect(button(page, "Unwrap Gift")).toBeVisible();
  await capture(page, "gift-unwrapping");
  await button(page, "Close gift").click();
  await expect(page.getByText(/First opened/)).toHaveCount(0);
  await button(page, "Open Gift").click();
  await button(page, "Unwrap Gift").click();
  await expect(
    page.getByRole("dialog").getByText("A sky full of wishes"),
  ).toBeVisible();
  await button(page, "Close gift").click();
  await expect(page.getByText(/First opened/)).toBeVisible();
  await button(page, "Love").click();
  await expect(button(page, "Love")).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Your comment").fill("A little starlight for two.");
  await button(page, "Add comment").click();
  await expect(button(page, "Edit comment")).toBeVisible();
  await capture(page, "gift-opened");
  const allowed = await page.request.get(
    page.url().replace("/gifts/", "/visit/"),
    { maxRedirects: 0 },
  );
  expect(allowed.status()).toBe(303);
  expect(allowed.headers().location).toBe("https://example.com/");
  await button(page, "Edit comment").click();
  await page.getByLabel("Update your comment").fill("Revised text");
  await button(page, "Save comment").click();
  await expect(page.getByText("Revised text")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await button(page, "Delete comment").click();
  await expect(page.getByText("Revised text")).toHaveCount(0);
  await page.goto("/settings");
  await button(page, "Dark").click();
  await expect(page.locator(".shell")).toHaveAttribute("data-theme", "dark");
  await page.goto("/gifts");
  await expect(link(page, "Revisit Gift")).toHaveCount(2);
  await capture(page, "gift-dark");
});
test("mobile create, preview, schedule, edit and delete", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 844 });
  await enter(page);
  await button(page, "Create").click();
  await page.getByRole("dialog").getByText("Create Gift").click();
  await page.getByLabel("Gift title").fill("Sunset walk");
  await page
    .getByLabel("Short description")
    .fill("A quiet evening by the water.");
  await page.getByLabel("Personal message").fill("Meet me at sunset.");
  await button(page, "Moonlit Ocean").click();
  await page.setViewportSize({ width: 1366, height: 980 });
  await capture(page, "gift-create");
  await page.setViewportSize({ width: 320, height: 740 });
  const next = () => button(page, "Continue").click();
  await next();
  await page.getByLabel("Website URL").fill("https://bad.example.com");
  await next();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Website URL").fill("https://example.com");
  await button(page, "Check website").click();
  await expect(page.getByText("Preview example.com in new tab")).toBeVisible();
  await next();
  await button(page, "Sleeping Cat").click();
  await button(page, "Preview wrapping").click();
  await button(page, "Unwrap Gift").click();
  await button(page, "Close gift").click();
  await next();
  await page.getByLabel("Delivery method").selectOption("Schedule for Later");
  await page
    .getByLabel(/Unlock date/)
    .fill(
      wallTime(new Date(Date.now() + 3600000).toISOString(), "Asia/Manila"),
    );
  await page.getByLabel("Before unlocking").selectOption("hidden");
  await button(page, "Review gift").click();
  await button(page, "Schedule for Later").click();
  await expect(page.getByText(/Completely hidden/)).toBeVisible();
  await link(page, "Edit gift").click();
  await page.getByLabel("Gift title").fill("Sunrise walk");
  await next();
  await next();
  await next();
  await page.getByLabel("Delivery method").selectOption("Send Immediately");
  await button(page, "Review gift").click();
  await button(page, "Send Immediately").click();
  await expect(
    page.getByRole("heading", { name: "Sunrise walk" }),
  ).toBeVisible();
  await expect(page.getByText(/First opened/)).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await button(page, "Delete gift").click();
  await expect(page.getByText("Made with love")).toBeVisible();
  await expect(page.getByText("Sunrise walk")).toHaveCount(0);
});
test("responsive collection and editor", async ({ page }) => {
  await enter(page);
  await page.goto("/gifts");
  await expect(page.getByText("Our first monthsary")).toBeVisible();
  const widths = [320, 375, 390, 768, 1024, 1366, 1440];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await capture(page, width === 390 ? "gift-mobile" : "width-shelf-" + width);
  }
  await link(page, "Create Gift").click();
  await expect(page.getByLabel("Gift title")).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    await capture(page, "width-form-" + width);
  }
});

test("draft save, filters and animation controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await enter(page);
  await page.goto("/gifts/new");
  await page.getByLabel("Gift title").fill("My surprise");
  for (let i = 0; i < 3; i++) await button(page, "Continue").click();
  await page.getByLabel("Delivery method").selectOption("Save as Draft");
  await button(page, "Review gift").click();
  await button(page, "Save as Draft").click();
  await expect(page.getByText("Private draft")).toBeVisible();
  await button(page, "Preview wrapping").click();
  await button(page, "Unwrap Gift").click();
  await button(page, "Skip Animation").click();
  await button(page, "Replay Animation").click();
  await button(page, "Skip Animation").click();
  await page.keyboard.press("Escape");
  await link(page, "All Gifts").click();
  await button(page, "Drafts").click();
  await expect(
    page.getByRole("heading", { name: "My surprise" }),
  ).toBeVisible();
  await page.getByLabel("Filter category").selectOption("Birthday");
  await expect(page.getByText("No gifts here yet")).toBeVisible();
  await page.getByLabel("Filter category").selectOption("Just Because");
  await page.getByLabel("Sort gifts").selectOption("Oldest");
  await expect(page.locator(".giftCard h2").first()).toHaveText(
    "A quiet Sunday",
  );
});
