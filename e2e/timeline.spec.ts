import { test, expect, type Page } from "@playwright/test";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function login(page: Page) {
  await page.goto("/login");
  await page.getByText("Explore fictional preview").click();
  await expect(page.locator(".peek").first()).toBeVisible({ timeout: 40000 });
}
async function capture(page: Page, name: string, keep = true) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images).map((i) => {
        i.loading = "eager";
        return i.decode().catch(() => {});
      }),
    );
  });
  expect(
    await page.evaluate(() =>
      Math.max(
        document.documentElement.scrollWidth - innerWidth,
        document.querySelector("main")!.scrollWidth -
          document.querySelector("main")!.clientWidth,
      ),
    ),
  ).toBeLessThanOrEqual(1);
  await page.screenshot({
    path: (keep ? "docs/screens/timeline/" : "test-results/") + name + ".png",
  });
}
test("timeline layouts and accessible actions", async ({ page }) => {
  test.setTimeout(150000);
  await login(page);
  await page.setViewportSize({ width: 1440, height: 1020 });
  await page.locator(".timelinePeek").scrollIntoViewIfNeeded();
  await capture(page, "dashboard");
  await page.goto("/timeline");
  const cards = page.locator(".moment[role=article]");
  await expect(cards).toHaveCount(10, { timeout: 20000 });
  for (const width of [1440, 1366, 1024, 768, 390, 375, 320]) {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1040 });
    await capture(page, "timeline-" + width, [1440, 390].includes(width));
  }
  await button(page, "Create").click();
  await page.getByRole("link", { name: "Create Post" }).click();
  await expect(page.getByLabel("Post text")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/timeline$/);
  await page.setViewportSize({ width: 1366, height: 900 });
  await button(page, "Feeling").click();
  await page
    .getByLabel("Post text")
    .fill("Today felt like a little holiday. 🌻");
  await capture(page, "composer");
  await page.goto("/timeline");
  await cards
    .nth(1)
    .locator(".collage")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await capture(page, "photos");
  await cards.nth(1).locator(".reactor>button").click();
  await capture(page, "reactions");
  await button(page, "Care").click();
  await expect(cards.nth(1).locator(".reactor>button")).toHaveText("Care");
  await cards.nth(1).getByText("Comment · 2").click();
  await page.getByText("View replies (1)").click();
  await expect(page.getByText("It’s a date.", { exact: false })).toBeVisible();
  await capture(page, "comments");
  await page.keyboard.press("Escape");
  await cards.nth(1).locator(".collage button").first().click();
  await expect(page.locator(".stage img")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.emulateMedia({ colorScheme: "dark" });
  await capture(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  for (const path of [
    "timeline/saved",
    "timeline/drafts",
    "profile",
    "profile/partner",
    "notifications",
  ]) {
    await page.goto("/" + path);
    await expect(
      page.locator(path === "notifications" ? ".notice" : ".moment").first(),
    ).toBeVisible();
    await capture(page, path.replace("/", "-"));
  }
  await page.getByText("Mark all as read").click();
  await expect(page.locator(".notice[data-unread=true]")).toHaveCount(0);
});
test("draft to published, filters, comments, optimistic rollback and session isolation", async ({
  page,
  browser,
}) => {
  test.setTimeout(100000);
  expect(
    (
      await page.request.post("/api/timeline", {
        headers: { origin: "http://127.0.0.1:3188" },
        data: { op: "feed" },
      })
    ).ok(),
  ).toBe(false);
  await login(page);
  await page.goto("/timeline");
  await button(page, "Add Memory").click();
  await page.locator(".pickMem button").first().click();
  await page.getByLabel("Post text").fill("Fictional evening <script>");
  await button(page, "Save as Draft").click();
  await expect(page).toHaveURL(/drafts$/);
  const card = page.locator(".moment").filter({ hasText: "Fictional evening" });
  await card.getByRole("button", { name: "Resume draft" }).click();
  await button(page, "Publish Post").click();
  await expect(page).toHaveURL(/\/timeline$/);
  await expect(card).toHaveCount(1);
  await page.route("**/api/timeline", async (r) =>
    r.request().postDataJSON().op === "react" ? r.abort() : r.continue(),
  );
  await card.getByText("React", { exact: true }).click();
  await button(page, "Wow").click();
  await expect(card.getByRole("alert")).toBeVisible();
  await page.unroute("**/api/timeline");
  await card.getByText("Comment", { exact: true }).click();
  await page.getByLabel("Write a comment").fill("Our evening");
  await page.getByLabel("Write a comment").press("Enter");
  await expect(page.getByText("Our evening", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Search timeline").fill("Fictional evening");
  await button(page, "Search").click();
  await expect(page.locator(".moment")).toHaveCount(1);
  const second = await browser.newPage();
  await login(second);
  await second.goto("/timeline");
  await expect(second.locator(".moment")).toHaveCount(10);
  await expect(second.getByText("Fictional evening")).toHaveCount(0);
  await second.close();
  await page.goto("/timeline");
  await expect(page.locator(".moment")).toHaveCount(10);
  const another = await page.context().newPage();
  await another.goto("/timeline/new");
  await another.getByLabel("Post text").fill("Fresh page in our book");
  await button(another, "Publish Post").click();
  await expect(another).toHaveURL(/\/timeline$/);
  await expect(
    another.locator(".moment").filter({ hasText: "Fresh page in our book" }),
  ).toBeVisible();
  await another.close();
  await page.bringToFront();
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await button(page, "New moments available").click({ timeout: 10000 });
  await expect(page.getByText("Fresh page in our book")).toBeVisible();
  await button(page, "Load more").click();
  await expect(page.locator(".moment")).toHaveCount(15);
});
