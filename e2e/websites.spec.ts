import { test, expect } from "@playwright/test";
test("garden preview and publication", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto("/login");
  await page.getByText("Explore fictional preview").click();
  await expect(page.locator(".peek").first()).toBeVisible({ timeout: 40000 });
  await page.goto("/gifts/new");
  await page.getByLabel("Gift title").fill("Tiny garden");
  await page.getByLabel("Personal message").fill("One for each star.");
  const next = () =>
    page.getByRole("button", { name: "Continue", exact: true }).click();
  await next();
  await page.getByRole("button", { name: /Upload Website/i }).click();
  await expect(page.locator(".zipDrop")).toBeEnabled({ timeout: 15000 });
  const upload = () =>
    page
      .getByLabel("Website ZIP")
      .setInputFiles("fixtures/a-little-garden.zip");
  await upload();
  const preview = page
    .getByRole("button", { name: "Preview website", exact: true })
    .first();
  await expect(preview).toBeVisible({ timeout: 20000 });
  await preview.click();
  const garden = page.frameLocator("iframe");
  await expect(garden.getByRole("heading")).toHaveText(
    "A Little Garden for You",
    { timeout: 15000 },
  );
  expect(
    await garden.locator("body").evaluate(() => {
      try {
        void parent.document;
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
  expect(
    await garden.locator("body").evaluate(async () => {
      try {
        await fetch("http://127.0.0.1:3188/login", { mode: "no-cors" });
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
  await garden.getByLabel("First star").click();
  await expect(garden.locator("p")).toContainText("strawberry");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({
      path: "docs/screens/websites/garden-" + width + ".png",
    });
  }
  await garden.getByText("Open my letter", { exact: false }).click();
  await expect(garden.locator("p")).toContainText("tomorrow");
  await page.getByRole("button", { name: "Close preview" }).click();
  await upload();
  await expect(
    page.getByRole("button", { name: "Preview website", exact: true }),
  ).toHaveCount(2, { timeout: 20000 });
  await page.getByRole("button", { name: "Use version 1" }).click();
  await next();
  await next();
  await page.getByRole("button", { name: "Review gift" }).click();
  await page.getByRole("button", { name: /Send Immediately/i }).click();
  await expect(
    page.getByRole("link", { name: /website/i }).first(),
  ).toBeVisible();
  await page
    .getByRole("link", { name: /website/i })
    .first()
    .click();
  await expect(page.frameLocator("iframe").getByRole("heading")).toHaveText(
    "A Little Garden for You",
    { timeout: 15000 },
  );
});
