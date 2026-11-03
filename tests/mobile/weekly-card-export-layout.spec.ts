import { expect, test } from "@playwright/test";

test("weekly image export stays clipped and download controls do not resize", async ({ page }) => {
  await page.goto("/weekly-discovery", { waitUntil: "domcontentloaded" });
  const exportMount = page.locator("[data-weekly-export-mount]");
  const exportTarget = page.locator("#weekly-card-export-target");
  const download = page.getByRole("button", { name: "دانلود تصویر" });

  await expect(exportMount).toHaveCSS("width", "0px");
  await expect(exportMount).toHaveCSS("height", "0px");
  await expect(exportMount).toHaveCSS("overflow", "hidden");
  await expect(exportTarget).toBeAttached();

  for (const width of [375, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(download).toBeVisible();
    const original = await download.boundingBox();
    expect(original?.height).toBe(48);

    await download.locator("span").first().evaluate((span) => {
      span.textContent = "در حال ساخت...";
    });

    const loading = await download.boundingBox();
    expect(loading?.height).toBe(48);
    expect(loading?.width).toBe(original?.width);

    await download.locator("span").first().evaluate((span) => {
      span.textContent = "دانلود تصویر";
    });
  }

  const targetSize = await exportTarget.evaluate((target) => ({
    width: target.getBoundingClientRect().width,
    height: target.scrollHeight,
  }));
  expect(targetSize.width).toBe(960);
  expect(targetSize.height).toBeGreaterThan(350);
  expect(targetSize.height).toBeLessThan(1400);
});
