import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("terms navigation shows collapsible topic sub-sections without quick access cards", () => {
  const source = read("app/terms/page.tsx");
  for (const marker of ["موضوعات قوانین", "terms-mobile-navigation", "groupSections.map", "group-open/topic", "onClearSearch", "target instanceof HTMLDetailsElement", "navigationGroups.map", "termsSections.slice(first - 1, next - 1)", "scrollIntoView"]) {
    assert.ok(source.includes(marker), `Terms navigation is missing: ${marker}`);
  }
  assert.ok(!source.includes("دسترسی سریع"));
  assert.ok(!source.includes("const shortcuts ="));
  assert.ok(!source.includes("shortcuts.map"));
});
test("terms page has no internal publishing instructions or contact placeholders", () => {
  const page = read("app/terms/page.tsx");
  const content = read("app/terms/terms-data.ts");
  assert.ok(!page.includes("این صفحه بر اساس متن قوانین ارائه‌شده آماده شده است"));
  for (const marker of ["[ایمیل درج شود]", "[شماره درج شود]", "[ساعات درج شود]"]) assert.ok(!content.includes(marker));
  assert.ok(content.includes("www.ravaaj.ir/contact"));
  assert.ok(content.includes("ادامه استفاده از رواج به معنای پذیرش این شرایط است"));
  assert.ok(content.includes("فقط برای همراهی‌های منتخب و از مسیر رسمی آن"));
  const intro = content.split("export const introParagraphs: string[] = [")[1]?.split("];")[0] ?? "";
  assert.ok(intro.length < 550, "The terms introduction should remain appropriately concise");
  assert.ok(!content.includes("امکان استفاده از خدمات رواج وجود ندارد"));
});
