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
  assert.match(registrar, /serviceWorker\.register\("\/sw\.js"/);
  assert.match(registrar, /updateViaCache:\s*"none"/);
  assert.match(registrar, /await registration\.update\(\)/);
  assert.match(registrar, /window\.isSecureContext/);
  assert.match(worker, /request\.mode === "navigate" && acceptsHtml/);
  assert.match(worker, /handleNavigation\(event\)/);
  assert.match(worker, /navigationPreload\.enable/);
  assert.match(worker, /error instanceof TypeError/);
  assert.match(worker, /isPrivatePath/);
  assert.doesNotMatch(worker, /navigator\.onLine/);
  assert.match(offlinePage, /\/api\/health/);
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


test("public pages use native scrolling and compositor-friendly header progress", () => {
  const layout = read("app/layout.tsx");
  const globals = read("app/globals.css");
  const smoothScroll = read("components/SmoothScroll.tsx");
  const scrollManager = read("components/ScrollManager.tsx");
  const header = read("components/layout/Header.tsx");

  assert.match(layout, /<SmoothScroll\s*\/>/);
  assert.match(smoothScroll, /document\.scrollingElement/);
  assert.match(smoothScroll, /root\.style\.scrollBehavior = "auto"/);
  assert.match(smoothScroll, /root\.style\.scrollBehavior = previousInlineScrollBehavior/);
  assert.match(smoothScroll, /__ravajSmoothScrollTo/);
  assert.match(smoothScroll, /options\.immediate \|\| motionPreference\.matches/);
  assert.match(smoothScroll, /window\.scrollTo\(\{ top, left: 0, behavior: "smooth" \}\)/);
  assert.doesNotMatch(smoothScroll, /addEventListener\("wheel"/);
  assert.doesNotMatch(smoothScroll, /event\.preventDefault\(\)/);
  assert.doesNotMatch(smoothScroll, /requestAnimationFrame/);
  assert.doesNotMatch(globals, /html\.ravaj-smooth-scroll-active/);
  assert.match(scrollManager, /scrollPageTo\(0\)/);
  assert.match(scrollManager, /__ravajSmoothScrollTo/);
  assert.match(header, /absolute inset-x-3 top-1 z-40 h-4/);
  assert.match(header, /aria-label="میزان پیمایش صفحه"/);
  assert.match(header, /right: 0[\s\S]*width: 100%/);
  assert.match(header, /border-radius: 9999px/);
  assert.match(header, /ravaj-scroll-progress-layer/);
  assert.match(header, /--ravaj-scroll-progress-scale[\s\S]*progress >= 0\.003/);
  assert.match(header, /transform: scaleX\(var\(--ravaj-scroll-progress-scale\)\)/);
  assert.match(header, /transform-origin: right center/);
  assert.match(header, /will-change: transform, opacity/);
  assert.doesNotMatch(header, /desktopScrollProgressTrackRef|mobileScrollProgressTrackRef/);
  assert.doesNotMatch(header, /animation-timeline: scroll/);
  assert.match(header, /"\/me"[\s\S]*"\/admin"[\s\S]*"\/creator"/);
});

test("offline page uses the real Rawag icon and accurate production copy", () => {
  const offline = read("app/offline/page.tsx");
  const worker = read("app/sw.js/route.ts");

  assert.match(offline, /ResilientImage/);
  assert.match(offline, /src="\/icons\/ravaj\.svg"/);
  assert.match(offline, /فعلاً به رواج دسترسی نداریم/);
  assert.match(offline, /ممکن است اتصال اینترنت ناپایدار باشد یا ارتباط با سرور رواج موقتاً پاسخ ندهد/);
  assert.match(offline, /بررسی دوباره/);
  assert.doesNotMatch(offline, /اتصال اینترنت برقرار نیست/);
  assert.doesNotMatch(offline, /مرورگر واقعاً نتواند/);
  assert.match(worker, /rawag-public-v6/);
  assert.match(worker, /request\.mode === "navigate" && acceptsHtml/);
});


test("header progress sits inside the complete header panel without layout work", () => {
  const header = read("components/layout/Header.tsx");

  assert.match(header, /ravaj-header-panel[\s\S]*ravaj-scroll-progress-layer/);
  assert.match(header, /ravaj-scroll-progress-layer[\s\S]*absolute inset-x-3 top-1 z-40 h-4/);
  assert.match(header, /linear-gradient\([\s\S]*#c4b5fd[\s\S]*#9f7aea[\s\S]*#7c3aed[\s\S]*#5b21b6/);
  assert.match(header, /height: 4px[\s\S]*border-radius: 9999px/);
  assert.match(header, /--ravaj-scroll-progress-scale[\s\S]*progress >= 0\.003/);
  assert.match(header, /transform: scaleX\(var\(--ravaj-scroll-progress-scale\)\)/);
  assert.match(header, /transform-origin: right/);
  assert.match(header, /will-change: transform, opacity/);
  assert.doesNotMatch(header, /--ravaj-scroll-progress-width|will-change: width/);
  assert.match(header, /inset 0 1px 0 rgba\(255, 255, 255, 0\.68\)/);
  assert.doesNotMatch(header, /ravaj-scroll-progress-fill::after/);
  assert.doesNotMatch(header, /mix-blend-mode: screen/);
  assert.doesNotMatch(header, /desktopScrollProgressRef|mobileScrollProgressRef/);
});

test("how-it-works avoids continuous paint work while the page scrolls", () => {
  const howItWorks = read("components/Sections/RavajHowItWorksSection.tsx");

  assert.match(howItWorks, /id="how-ravaj-works"/);
  assert.match(howItWorks, /رواج چگونه کار می‌کند/);
  assert.match(howItWorks, /label="کاربران"[\s\S]*label="سازنده‌ها"/);
  assert.doesNotMatch(howItWorks, /"use client"/);
  assert.doesNotMatch(howItWorks, /animation:[^;\n]*infinite/);
  assert.doesNotMatch(howItWorks, /ravajHowIconFloat|ravajHowIconInnerBreath/);
  assert.doesNotMatch(howItWorks, /blur-(?:xl|2xl|3xl)|filter:\s*blur/);
  assert.match(howItWorks, /animation: ravajHowCardIn[^;]*(?:both|backwards)/);
});

test("landing decorations avoid infinite animation loops during scrolling", () => {
  const banner = read("components/Banner/banner.tsx");
  const promo = read("components/Sections/RavajPromoCardsSection.tsx");
  const categories = read("components/Sections/DasteBandiSection.tsx");

  for (const source of [banner, promo, categories]) {
    assert.doesNotMatch(source, /animation:[^;\n]*infinite/);
    assert.doesNotMatch(source, /animate-\[[^\]]+_infinite\]/);
  }
});

test("mobile swipe decks preserve native vertical scrolling and avoid continuous layout work", () => {
  const deck = read("components/shared/PerformantCardCarousel.tsx");
  const globals = read("app/globals.css");
  const hamrahi = read("components/Sections/HamrahiHighlightsSection.tsx");
  const needs = read("components/Sections/KashYekiMisakhtSection.tsx");
  const ideas = read("components/Sections/IdeasToProductsSection.tsx");

  assert.match(deck, /DragAxis = "pending" \| "horizontal" \| "vertical"/);
  assert.match(deck, /absY > absX \* HORIZONTAL_LOCK_RATIO/);
  assert.match(deck, /requestAnimationFrame/);
  assert.match(deck, /DECK_SETTLE_MS = 380/);
  assert.match(deck, /DECK_SNAP_BACK_MS = 300/);
  assert.match(deck, /setActiveIndex\(nextIndex\);[\s\S]*setTimeout\(\(\) => \{[\s\S]*resetInlineDeck\(\)[\s\S]*\}, DECK_SETTLE_MS\)/);
  assert.match(deck, /if \(settlingRef\.current\) \{[\s\S]*resetInlineDeck\(\);[\s\S]*\}/);
  assert.doesNotMatch(deck, /settlingRef\.current\s*\|\|\s*itemCount <= 0/);
  assert.match(deck, /setPointerCapture/);
  assert.match(deck, /onPointerLeave=\{finishDrag\}/);
  assert.doesNotMatch(deck, /itemCount <= 1\s*\|\|/);
  assert.match(deck, /itemCount > 1[\s\S]*previewIndex/);
  assert.match(deck, /itemCount > 1 \? \([\s\S]*ravaj-card-deck-swipe-knob[\s\S]*swipeHint[\s\S]*ravaj-card-deck-swipe-arrow/);
  assert.doesNotMatch(deck, /setDragOffset|ResizeObserver/);
  assert.match(globals, /touch-action: pan-y pinch-zoom/);
  assert.match(globals, /data-dragging="true"[\s\S]*will-change: transform, opacity/);
  assert.match(globals, /@keyframes ravaj-card-deck-swipe-knob[\s\S]*translate3d/);
  assert.doesNotMatch(globals, /@keyframes ravaj-card-deck-swipe-knob[\s\S]{0,260}\bleft:/);
  assert.doesNotMatch(hamrahi, /filter: blur|will-change: transform, opacity, filter|perspective: 1200px/);
  assert.doesNotMatch(needs, /filter: blur|will-change: transform, opacity, filter|perspective: 1200px/);
  assert.match(hamrahi, /PerformantCardCarousel/);
  assert.match(needs, /PerformantCardCarousel/);
  assert.match(deck, /labels\.map[\s\S]*itemCount > 1 \? \([\s\S]*ravaj-card-deck-swipe-knob[\s\S]*<span>\{swipeHint\}<\/span>[\s\S]*ravaj-card-deck-swipe-arrow[\s\S]*\) : null/);
  assert.match(ideas, /PerformantCardCarousel/);
  assert.match(ideas, /swipeHint="برای دیدن ایده‌های بعدی، کارت را ورق بزن"/);
  assert.doesNotMatch(ideas, /ResizeObserver|setDragOffset|ideas-swipe-knob|ideas-swipe-arrow/);
});
