import { test, expect } from "@playwright/test";
test("private roll and albums", async ({ page }) => {
  test.setTimeout(180000);
  await page.goto("/login");
  await page.getByText("Explore fictional preview").click();
  await expect(page.locator(".recent img").first()).toBeVisible({
    timeout: 45000,
  });
  for (const width of [320, 375, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/memories");
    await expect(page.locator(".tiles button")).toHaveCount(10);
    expect(
      await page.evaluate(
        () =>
          document.querySelector("main")!.scrollWidth -
          document.querySelector("main")!.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);
    await page.evaluate(() =>
      Promise.all(
        [...document.images].map((i) => {
          i.loading = "eager";
          return i.decode();
        }),
      ),
    );
    await page.screenshot({ path: "test-results/media-" + width + ".png" });
  }
  for (const width of [1440, 390]) {
    const shot = async (name: string) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images].map((i) => {
            i.loading = "eager";
            return i.decode();
          }),
        );
      });
      expect(
        await page.evaluate(
          () => document.querySelector("main")!.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(1);
      await page.screenshot({
        path: "docs/screens/media/" + name + "-" + width + ".png",
        fullPage: width > 900 && !["viewer", "video"].includes(name),
      });
    };
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    await page.goto("/");
    await expect(page.locator(".recent img").first()).toBeVisible();
    await shot("dashboard");
    if (width === 390) {
      await page.locator(".recent").scrollIntoViewIfNeeded();
      await shot("dashboard-recent");
    }
    await page.goto("/memories");
    const tiles = page.locator(".tiles button");
    await expect(tiles).toHaveCount(10);
    await shot("gallery");
    await tiles.first().click();
    await expect(page.locator(".stage img")).toBeVisible();
    await shot("viewer");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".stage video")).toBeVisible();
    await page.locator(".stage video").evaluate(async (v: HTMLVideoElement) => {
      await v.play();
      v.currentTime = 2;
      v.pause();
    });
    await shot("video");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Recently Deleted" }).click();
    await expect(tiles).toHaveCount(1);
    await shot("trash");
    await page.goto("/memories/albums");
    await expect(page.locator(".albumgrid a")).toHaveCount(5);
    await shot("albums");
    await page.getByText("Our First Monthsary").click();
    await expect(tiles.first()).toBeVisible();
    await shot("album");
    await page.goto("/memories/upload");
    const file = page.getByLabel("Choose files");
    await expect(file).toBeEnabled();
    await file.setInputFiles("fixtures/sunset.jpg");
    await expect(page.getByLabel("Caption")).toBeVisible();
    await shot("upload");
    await page.goto("/settings");
    await expect(page.getByText(/used or reserved/)).toBeVisible();
    await shot("storage");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/memories");
    await expect(tiles).toHaveCount(10);
    await shot("dark");
    await page.emulateMedia({ colorScheme: "light" });
  }
});

test("batch publishing, video range and private preview sessions", async ({
  page,
  browser,
}) => {
  await page.goto("/login");
  await page.getByText("Explore fictional preview").click();
  await expect(page.locator(".recent img").first()).toBeVisible({
    timeout: 25000,
  });
  await page.goto("/memories/upload");
  const file = page.getByLabel("Choose files");
  await expect(file).toBeEnabled();
  await file.setInputFiles(["fixtures/sunset.jpg", "fixtures/sunset.webm"]);
  await page.getByLabel("Caption").first().fill("Our little beach");
  await page.getByText("Publish memories").click();
  await expect(page.getByText("Published", { exact: true })).toHaveCount(2, {
    timeout: 25000,
  });
  await page.goto("/memories");
  const video = page.locator(".tiles button:has(small)").first();
  await video.click();
  const path = await page.locator(".stage video").getAttribute("src");
  const res = await page.request.get(path!, {
    headers: { Range: "bytes=10-19" },
  });
  expect(res.status()).toBe(206);
  expect((await res.body()).length).toBe(10);
  const outsider = await browser.newContext();
  expect(
    (await outsider.request.get(new URL(path!, page.url()).href)).ok(),
  ).toBe(false);
  await outsider.close();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Create Album" }).click();
  await page.getByLabel("Album title").fill("Summer");
  await page.getByText("Save album").click();
  await expect(page.getByRole("heading", { name: "Summer" })).toBeVisible();
  await page.goto("/profile");
  await page.getByText("Change profile picture").click();
  await page.getByLabel("Profile photo").setInputFiles("fixtures/sunset.jpg");
  await expect(page.getByAltText("Preview")).toBeVisible();
  await page.getByText("Save picture").click();
  await expect(page.locator(".profileIntro .avatar img")).toBeVisible();
  await page.getByText("Remove picture").click();
  await expect(page.locator(".avatar img")).toHaveCount(0);
});

test("draft cover reads require visible gift and never enter the shared roll", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByText("Explore fictional preview").click();
  await expect(page.locator(".recent img").first()).toBeVisible({
    timeout: 25000,
  });
  await page.goto("/gifts");
  await page.getByRole("button", { name: "Drafts" }).click();
  await page.getByRole("link", { name: "Manage gift" }).click();
  await page.getByText("Customize cover").click();
  await page.getByLabel("Cover photo").setInputFiles("fixtures/sunset.jpg");
  await page.getByText("Save picture").click();
  const image = page.locator(".private-cover");
  await expect(image).toBeVisible();
  const url = new URL((await image.getAttribute("src"))!, page.url());
  expect((await page.request.get(url.href)).status()).toBe(200);
  url.searchParams.delete("gift");
  expect((await page.request.get(url.href)).ok()).toBe(false);
  await page.getByText("Use illustration").click();
  await expect(image).toHaveCount(0);
  await page.getByText("Choose shared photo").click();
  await page.locator(".picture .mini button").first().click();
  await page.getByText("Save picture").click();
  await expect(image).toBeVisible();
  await page.goto("/memories");
  await expect(page.locator(".tiles button")).toHaveCount(10);
});
