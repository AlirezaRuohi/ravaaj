import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public discovery pages keep server data and exact auth return targets", () => {
  const productsPage = read("app/products/page.tsx");
  const productClient = read("app/products/ProductListClient.tsx");
  const homePage = read("app/page.tsx");
  const proxy = read("proxy.ts");

  assert.match(productsPage, /dbListProducts/);
  assert.match(productsPage, /initialProducts=/);
  assert.match(productClient, /initialProducts\.map\(apiToProduct\)/);
  assert.match(homePage, /getInitialHomeNeeds/);
  assert.match(homePage, /initialNeeds=\{initialNeeds\}/);
  assert.match(proxy, /`\$\{pathname\}\$\{request\.nextUrl\.search\}`/);
});

test("public landing avoids synthetic metrics and renders the user path first", () => {
  const categories = read("components/Sections/DasteBandiSection.tsx");
  const howItWorks = read("components/Sections/RavajHowItWorksSection.tsx");
  const usersPosition = howItWorks.indexOf('label="کاربران"');
  const makersPosition = howItWorks.indexOf('label="سازنده‌ها"');

  assert.doesNotMatch(categories, /\+۱۸٪|۲۹ مطلب|۲۶ ابزار|۱۹ محصول|۳۸ لانچ|۲۴ لانچ/);
  assert.ok(usersPosition >= 0 && makersPosition > usersPosition);
});

test("search fallback and campaign UI do not expose duplicate loading copy or raw states", () => {
  const loading = read("app/search/loading.tsx");
  const overview = read("components/hamrahi/CampaignOverview.tsx");
  const campaigns = read("lib/data/campaigns.ts");

  assert.doesNotMatch(loading, /در حال آماده‌سازی نتیجه‌ها|در حال بارگذاری نتیجه‌ها/);
  assert.match(overview, /held:\s*"مبلغ نزد رواج نگهداری می‌شود"/);
  assert.match(campaigns, /publicCampaignMakerRole/);
});

test("homepage restores hamrahi highlights without reviving idea as an entity", () => {
  const homePage = read("app/page.tsx");
  const hamrahiSection = read("components/Sections/HamrahiHighlightsSection.tsx");

  assert.match(homePage, /getInitialHomeHamrahi/);
  assert.match(homePage, /<HamrahiHighlightsSection items=\{initialHamrahi\}/);
  assert.match(hamrahiSection, /<span>همراهی‌ها<\/span>/);
  assert.match(hamrahiSection, /href="\/hamrahi"/);
  assert.match(hamrahiSection, /href="\/me\?view=hamrahi-submit"/);
  assert.doesNotMatch(hamrahiSection, /ایده‌ها|ثبت ایده|دعوت‌های همراهی/);
});

test("legacy offline fallback is removed and existing service workers are cleaned up", () => {
  const layout = read("app/layout.tsx");
  const cleanup = read("components/ServiceWorkerCleanup.tsx");
  const robots = read("app/robots.ts");

  assert.match(layout, /<ServiceWorkerCleanup\s*\/>/);
  assert.doesNotMatch(layout, /PwaRegistrar/);
  assert.match(cleanup, /getRegistrations\(\)/);
  assert.match(cleanup, /registration\.unregister\(\)/);
  assert.match(cleanup, /rawag-public-/);
  assert.doesNotMatch(cleanup, /navigator\.onLine|addEventListener\(["']offline["']/);
  assert.doesNotMatch(robots, /\/offline/);
});

test("homepage does not render the removed core actions section", () => {
  const homePage = read("app/page.tsx");

  assert.doesNotMatch(homePage, /RavajCoreEntitiesSection/);
  assert.doesNotMatch(homePage, /در رواج چه کاری می‌توانی انجام بدهی/);
});

