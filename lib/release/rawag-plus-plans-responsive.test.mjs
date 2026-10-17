import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const css = read("app/pricing/plus-store.module.css");
const page = read("app/pricing/PlusStoreClient.tsx");
const homeHero = read("components/Banner/banner.tsx");
const about = read("app/about/page.tsx");
const browser = read("tests/mobile/rawag-plus-plans-responsive.spec.ts");
const explanations = read("lib/revenue/plus-v2-addon-explanations.ts");
const tail = css.slice(css.indexOf("/* Match the public landing hero dimensions and spacing"));

test("Rawag Plus hero inherits the public landing's maximum width and desktop geometry", () => {
  assert.ok(homeHero.includes("max-w-[1440px]"));
  assert.ok(about.includes("max-w-[1440px]"));
  assert.ok(tail.includes("max-width: 1440px"));
  assert.ok(tail.includes("min-height: 620px"));
  assert.ok(tail.includes("min-height: 640px"));
  assert.ok(tail.includes("font-size: 56px"));
  assert.match(tail, /grid-template-columns:\s*minmax\(0,1\.04fr\) minmax\(0,\.96fr\)/);
  assert.ok(page.includes("className={styles.heroShell}"));
  assert.ok(page.includes("className={styles.mainContainer}"));
  assert.ok(page.indexOf("className={styles.heroShell}") < page.indexOf("className={styles.mainContainer}"));
  assert.ok(tail.includes("width: min(1320px, calc(100% - 40px))"));
});

test("mobile hero follows the actual landing's text-first and image-second approach", () => {
  assert.ok(tail.includes("flex-direction: column"));
  assert.ok(tail.includes("padding: 80px 20px 48px"));
  assert.ok(tail.includes("padding: 120px 24px 48px"));
  assert.ok(tail.includes("padding: 60px 40px 52px"));
  assert.ok(tail.includes("width: min(82vw,340px)"));
  assert.ok(tail.includes("grid-template-columns: repeat(2,minmax(0,1fr))"));
  assert.ok(page.includes("src={`${PLUS_STORE_IMAGE_BASE}/banner/rawag-plus-hero-banner-object.webp`}"));
});

test("four term selection and the 18 add-on cards adapt without page overflow", () => {
  assert.match(tail, /\.periodSwitch\s*\{[\s\S]*?grid-template-columns: repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(tail, /\.period,\.periodActive\s*\{[\s\S]*?min-width: 0/);
  assert.match(tail, /\.planGrid \{ grid-template-columns: minmax\(0,1fr\); gap: 24px; \}/);
  assert.match(tail, /\.categoryBar \{ overscroll-behavior-inline: contain; \}/);
  assert.ok(tail.includes("max-width: calc(100vw - 24px)"));
  assert.ok(page.includes('href="#plus-plans"'));
  assert.ok(page.includes('href="#plus-addons"'));
  for (const width of [320,375,390,768,1024,1440])
    assert.ok(browser.includes(`width: ${width}`));
});

test("service categories keep an intrinsic scrollable row with an adjacent expanding search", () => {
  const compact = css.slice(css.lastIndexOf("/* Keep search attached to the category chips"));
  assert.ok(compact.includes(".shopToolbar {\n  display: flex;"));
  assert.ok(compact.includes("justify-content: center"));
  assert.ok(compact.includes("width: max-content"));
  assert.ok(compact.includes("max-width: calc(100% - 59px)"));
  assert.ok(compact.includes("scrollbar-width: none"));
  assert.ok(compact.includes(".searchGroup {\n  display: flex;"));
  assert.ok(compact.includes("direction: rtl;"));
  assert.ok(compact.includes(".searchBoxOpen {"));
  assert.ok(compact.includes("transition: width .3s"));
  assert.ok(compact.includes("@media (max-width: 550px)"));
  assert.ok(page.includes('aria-label="دسته‌بندی خدمات جانبی"'));
  assert.ok(page.includes("styles.searchBoxOpen"));
});

test("every service details dialog provides comprehensive scope and terms", () => {
  assert.ok(page.includes("PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.result"));
  assert.ok(page.includes("hidden={!matchingAddonIds.has(addon.id)}"));
  assert.ok(page.includes('loading="lazy" unoptimized'));
  assert.ok(page.includes('loading="eager" unoptimized'));
  assert.ok(page.includes('disabled={!enabled}'));
  assert.ok(page.includes("states[addon.id]?.visible !== false"));
  assert.ok(css.includes(".addonCard[hidden] { display: none !important; }"));
  const pricingPage = read("app/pricing/page.tsx");
  const redirects = read("next.config.ts");
  assert.ok(pricingPage.includes("readPlusPublicAddonStates"));
  assert.ok(pricingPage.includes("index: false"));
  assert.ok(redirects.includes('source: "/rawag-plus-preview", destination: "/pricing"'));
  const adminApi = read("app/api/admin/rawag-plus/addons/route.ts");
  assert.ok(adminApi.includes("settings.manage"));
  assert.ok(adminApi.includes("isSameOriginMutation"));
  assert.ok(adminApi.includes("appendAdminAudit"));
  assert.ok(adminApi.includes("STALE_VERSION"));
  assert.ok(page.includes("PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.benefits.map"));
  assert.ok(page.includes("خرید و توضیحات"));
  assert.ok(css.includes("scrollbar-color: #bfa8e5 #f6f2fb"));
  assert.ok(css.includes("plusModalOpen"));
  assert.ok(page.includes('width={256} height={256} sizes="160px"'));
  assert.ok(page.includes("PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.steps"));
  assert.ok(page.includes("PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.conditions"));
  assert.ok(page.includes("فروش این خدمت هنوز فعال نیست"));
  const catalog = read("lib/revenue/plus-v2-addons.ts");
  const addonsOnly = catalog.slice(catalog.indexOf("export const PLUS_ADDONS:"));
  const ids = [...addonsOnly.matchAll(/\bid: "([a-z-]+)", title:/g)].map(match => match[1]);
  assert.equal(ids.length, 18);
  for (const id of ids) assert.ok(explanations.includes(`"${id}": {`), `missing addon explanation for ${id}`);
});
