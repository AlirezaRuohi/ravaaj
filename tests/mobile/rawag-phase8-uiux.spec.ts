import { expect, test } from "@playwright/test";

const viewports = [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1440, height: 900 },
] as const;

for (const viewport of viewports) {
  test(`phase 8 Rawag dropdown keeps RTL, focus and viewport bounds at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/e2e-fixtures/dashboard-mobile?workspace=workspace-fixture");
    const fixture = page.getByTestId("phase8-select-fixture");
    await expect(fixture).toBeVisible();
    const trigger = fixture.getByRole("button", { name: "نوع محتوا" });
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const listbox = page.getByRole("listbox", { name: "نوع محتوا" });
    await expect(listbox).toBeVisible();
    const rect = await listbox.boundingBox();
    expect(rect).not.toBeNull();
    expect(rect!.x).toBeGreaterThanOrEqual(-1);
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(viewport.width + 1);
    const scrollbar = await listbox.evaluate((el) => getComputedStyle(el).scrollbarWidth);
    expect(scrollbar).toBe("thin");
    await page.keyboard.press("End");
    await expect(listbox.getByRole("option", { name: "گزینه آزمایشی بلند شماره 28" })).toBeFocused();
    await page.keyboard.press("Home");
    await expect(listbox.getByRole("option", { name: "محصول" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("phase8-selected")).toHaveText("service");
    await expect(trigger).toBeFocused();
    await expect(listbox).toBeHidden();
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(listbox).toBeHidden();
    await expect(trigger).toBeFocused();
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(dimensions.width).toBeLessThanOrEqual(dimensions.client + 1);
  });
}

test("phase 8 custom dropdown respects reduced motion, without impacting selection", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/e2e-fixtures/dashboard-mobile?workspace=workspace-fixture");
  const trigger = page.getByRole("button", { name: "نوع محتوا" });
  await trigger.click();
  await page.getByRole("option", { name: "خدمت", exact: true }).click();
  await expect(page.getByTestId("phase8-selected")).toHaveText("service");
  await expect(trigger).toBeFocused();
});
