import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page) {
  await page.goto("/login");
  await page.getByText("Explore fictional preview").click();
  await expect(page.getByRole("heading", { name: /Good/ })).toBeVisible();
}
test("protected routes and recovery", async ({ page }) => {
  for (const path of [
    "/",
    "/notes",
    "/profile",
    "/settings",
    "/timeline",
    "/timeline/saved",
    "/notifications",
    "/timeline/drafts",
    "/profile/partner",
    "/gifts",
    "/gifts/new",
  ]) {
    const response = await page.goto(path);
    expect(page.url()).toContain("/login");
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  }
  await page.getByText("Forgot password?").click();
  await expect(page.getByText("Send reset link")).toBeVisible();
});
for (const width of [320, 375, 390, 768, 1024, 1366, 1440])
  test("layout " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await page.goto("/login");
    async function inspect(name: string) {
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveTitle("Moon & Bloom");
      if (name === "login" || width > 900) {
        const brand = page.locator(".brand:visible");
        await expect(brand).toHaveText("Moon & Bloom");
        expect(
          await brand.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        ).toBe(true);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path:
          (width === 390 || width === 1440
            ? "docs/screens/"
            : "test-results/") +
          name +
          "-" +
          width +
          ".png",
        fullPage: true,
        caret: "initial",
      });
    }
    await inspect("login");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.locator("#password")).toHaveAttribute("type", "text");
    await page.getByText("Explore fictional preview").click();
    await expect(page.getByText("Upcoming Special Days")).toBeVisible();
    await expect(page.getByText("View All Gifts")).toBeVisible();
    await inspect("home");
    if (width <= 900)
      expect(
        await page.evaluate(
          () =>
            document.querySelector("main")!.getBoundingClientRect().bottom <=
            document.querySelector(".bottom")!.getBoundingClientRect().top + 1,
        ),
      ).toBe(true);
    if (width <= 900) await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "Calendar", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Coming soon" }),
    ).toBeVisible();
  });
test("notes and preferences", async ({ page }) => {
  await enter(page);
  await page.getByRole("link", { name: "View all", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Little Love Notes", level: 1 }),
  ).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Leave a Note", exact: true }).click();
  await page.getByRole("textbox").fill("First draft");
  await page.getByText("Send note").click();
  await page.getByLabel("Edit note").click();
  await page.getByRole("textbox").fill("Revised");
  await page.getByText("Save changes").click();
  await page.reload();
  await page.getByText("Sent", { exact: true }).click();
  await expect(page.getByText("Revised")).toBeVisible();
  await page.getByLabel("Delete note").click();
  await page
    .getByRole("dialog")
    .getByText("Delete note", { exact: true })
    .click();
  await expect(page.getByText("Revised")).toHaveCount(0);
  await page.getByText("Received", { exact: true }).click();
  await expect(page.getByLabel("Edit note")).toHaveCount(0);
  await page.goto("/profile");
  await page.getByLabel("Nickname").fill("Luna");
  await page.getByText("Save profile").click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  await page.goto("/settings");
  await page.getByText("Dark", { exact: true }).click();
  await expect(page.locator(".shell")).toHaveAttribute("data-theme", "dark");
  await page.goto("/");
  await expect(page.getByText(/Good .*Luna/)).toBeVisible();
  await expect(page.locator(".shell")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login/);
});
