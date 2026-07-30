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

test("offline mode uses a real network fallback without interfering with online requests", () => {
  const layout = read("app/layout.tsx");
  const registrar = read("components/PwaRegistrar.tsx");
  const worker = read("app/sw.js/route.ts");
  const offlinePage = read("app/offline/page.tsx");
  const robots = read("app/robots.ts");

  assert.match(layout, /<PwaRegistrar\s*\/>/);
  assert.doesNotMatch(layout, /<ServiceWorkerCleanup\s*\/>/);
  assert.match(registrar, /serviceWorker\.register\(SERVICE_WORKER_URL/);
  assert.match(registrar, /process\.env\.NODE_ENV !== "production"/);
  assert.match(worker, /fetch\(request\)\.catch/);
  assert.match(worker, /request\.mode === "navigate"/);
  assert.match(worker, /isPrivatePath/);
  assert.doesNotMatch(worker, /navigator\.onLine/);
  assert.match(offlinePage, /Vazirmatn/);
  assert.match(offlinePage, /window\.addEventListener\("online",/);
  assert.match(robots, /\/offline/);
});

test("homepage does not render the removed core actions section", () => {
  const homePage = read("app/page.tsx");

  assert.doesNotMatch(homePage, /RavajCoreEntitiesSection/);
  assert.doesNotMatch(homePage, /در رواج چه کاری می‌توانی انجام بدهی/);
});

test("homepage uses one continuous canvas while preserving card shadows", () => {
  const homePage = read("app/page.tsx");
  const globals = read("app/globals.css");
  const hero = read("components/Banner/banner.tsx");
  const categories = read("components/Sections/DasteBandiSection.tsx");
  const launches = read("components/Sections/UpcomingLaunchesSection.tsx");
  const hamrahi = read("components/Sections/HamrahiHighlightsSection.tsx");
  const needs = read("components/Sections/KashYekiMisakhtSection.tsx");

  assert.match(homePage, /<main className="home-landing-canvas">/);
  assert.match(homePage, /home-ambient-band--/);
  assert.doesNotMatch(homePage, /HomeSectionTransition/);
  assert.match(globals, /\.home-landing-canvas/);
  assert.match(globals, /radial-gradient/);
  assert.match(hero, /overflow-visible bg-transparent/);
  assert.match(categories, /overflow-visible bg-transparent/);
  assert.match(launches, /overflow-visible bg-transparent/);
  assert.match(hamrahi, /overflow-visible bg-transparent/);
  assert.match(needs, /overflow-visible bg-transparent/);
  assert.match(categories, /shadow-\[/);
  assert.match(launches, /shadow-\[/);
});


test("public pages use accessible smooth scrolling and an RTL header progress rail", () => {
  const layout = read("app/layout.tsx");
  const globals = read("app/globals.css");
  const smoothScroll = read("components/SmoothScroll.tsx");
  const header = read("components/layout/Header.tsx");

  assert.match(layout, /<SmoothScroll\s*\/>/);
  assert.match(smoothScroll, /requestAnimationFrame\(animate\)/);
  assert.match(smoothScroll, /prefers-reduced-motion: reduce/);
  assert.match(smoothScroll, /canConsumeVerticalScroll/);
  assert.match(smoothScroll, /addEventListener\("wheel", onWheel, \{ passive: false \}\)/);
  assert.match(globals, /html\.ravaj-smooth-scroll-active/);
  assert.match(header, /transform-origin: right center/);
  assert.match(header, /aria-label="میزان پیمایش صفحه"/);
  assert.match(header, /desktopScrollProgressTrackRef/);
  assert.match(header, /mobileScrollProgressTrackRef/);
  assert.match(header, /"\/me"[\s\S]*"\/admin"[\s\S]*"\/creator"/);
});


test("offline page uses the real Rawag icon and concise production copy", () => {
  const offline = read("app/offline/page.tsx");
  const worker = read("app/sw.js/route.ts");

  assert.match(offline, /ResilientImage/);
  assert.match(offline, /src="\/icons\/ravaj\.svg"/);
  assert.match(offline, /اتصال اینترنت برقرار نیست/);
  assert.match(offline, /بررسی دوباره/);
  assert.doesNotMatch(offline, /مرورگر واقعاً نتواند/);
  assert.match(worker, /rawag-public-v5/);
  assert.match(worker, /request\.mode === "navigate" && acceptsHtml/);
});


test("header progress is above the menu and has a CSS scroll-timeline fallback pair", () => {
  const header = read("components/layout/Header.tsx");
  const smoothScroll = read("components/SmoothScroll.tsx");

  assert.match(header, /-top-\[10px\]/);
  assert.match(header, /animation-timeline: scroll\(root block\)/);
  assert.match(header, /--ravaj-scroll-progress/);
  assert.match(header, /transform-origin: right center/);
  assert.doesNotMatch(header, /-bottom-2 h-\[4px\]/);
  assert.match(smoothScroll, /BASE_LERP = 0\.105/);
  assert.match(smoothScroll, /fineInputBoost/);
  assert.match(smoothScroll, /window\.scrollTo\(\{ top: renderedY, left: 0, behavior: "auto" \}\)/);
});
