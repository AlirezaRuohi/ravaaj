import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`a blocked product draft explains missing requirements at ${width}px without hovering`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/e2e-fixtures/product-draft");
    const next = page.getByRole("button", { name: "ادامه", exact: true });
    await expect(next).toBeEnabled();
    await expect(page.getByText("نام محصول را وارد کن.", { exact: true }).first()).toBeVisible();
    await next.click();
    await expect(page.getByPlaceholder("نام محصول خود را وارد کنید")).toBeFocused();
    await expect(page.getByRole("button", { name: "ذخیره پیش‌نویس" })).toBeEnabled();
  });
}

test("same uncertain save is replayed, then edited values use the returned version and a new key", async ({ page }) => {
  const writes: Array<{ key: string | undefined; body: Record<string, unknown> }> = [];
  await page.route("**/api/products/fixture-draft", async (route) => {
    writes.push({ key: route.request().headers()["idempotency-key"], body: route.request().postDataJSON() });
    if (writes.length === 1) { await route.abort("failed"); return; }
    const updatedAt = writes.length === 2 ? "2026-01-02T00:00:00.000Z" : "2026-01-03T00:00:00.000Z";
    await route.fulfill({ json: { ok: true, updatedAt } });
  });
  await page.goto("/e2e-fixtures/product-draft");
  const name = page.getByPlaceholder("نام محصول خود را وارد کنید");
  const save = page.getByRole("button", { name: "ذخیره پیش‌نویس" });
  await name.fill("نمونهٔ اولیه");
  await save.click();
  await expect.poll(() => writes.length).toBe(1);
  await expect(save).toBeEnabled();
  await name.fill("نمونهٔ ویرایش شده");
  await save.click();
  await expect.poll(() => writes.length).toBe(3);
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[2].key).toBeTruthy();
  expect(writes[2].key).not.toBe(writes[0].key);
  expect(writes[2].body.name).toBe("نمونهٔ ویرایش شده");
  expect(writes[2].body.expectedUpdatedAt).toBe("2026-01-02T00:00:00.000Z");
});
