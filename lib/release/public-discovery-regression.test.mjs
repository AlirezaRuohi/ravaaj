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

test("home landing displays at most three real needs before and after hydration", () => {
  const home = read("app/page.tsx");
  const needsSection = read("components/Sections/KashYekiMisakhtSection.tsx");
  const homeNeedsBlock = home.split("async function getInitialHomeNeeds()")[1]?.split("async function getInitialHomeHamrahi()")[0] ?? "";
  assert.ok(homeNeedsBlock.includes(".slice(0, 3)"));
  assert.ok(needsSection.includes("initialNeeds.slice(0, 3)"));
  assert.ok(needsSection.includes("payload.needs.slice(0, 3)"));
  assert.ok(needsSection.includes("realNeeds.slice(0, 3).map"));
  assert.ok(needsSection.includes("PerformantCardCarousel"));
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
  assert.doesNotMatch(offlinePage, /\/api\/health|setInterval|fetch\(/);
  assert.match(offlinePage, /retryButton\?\.addEventListener\("click", returnToRequestedPage\)/);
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


test("public pages use accessible smooth scrolling and a full-width RTL header progress rail", () => {
  const layout = read("app/layout.tsx");
  const globals = read("app/globals.css");
  const smoothScroll = read("components/SmoothScroll.tsx");
  const scrollManager = read("components/ScrollManager.tsx");
  const header = read("components/layout/Header.tsx");

  assert.match(layout, /<SmoothScroll\s*\/>/);
  assert.match(smoothScroll, /DAMPING_AT_60_FPS = 0\.072/);
  assert.match(smoothScroll, /direction !== motionDirection/);
  assert.match(smoothScroll, /document\.documentElement\.scrollTop = top/);
  assert.match(smoothScroll, /__ravajSmoothScrollTo/);
  assert.match(smoothScroll, /addEventListener\("wheel", onWheel, \{ passive: false \}\)/);
  assert.match(smoothScroll, /const isLandingPage = pathname === "\/"/);
  assert.match(smoothScroll, /if \(isLandingPage\) \{\s*const lenis = new Lenis\(/);
  assert.match(smoothScroll, /pathname === "\/admin"[\s\S]*pathname\.startsWith\("\/admin\/"\)/);
  assert.match(smoothScroll, /pathname === "\/me"[\s\S]*pathname\.startsWith\("\/me\/"\)/);
  assert.match(smoothScroll, /if \(usesNativeDocumentScroll \|\| motionPreference\.matches\) \{[\s\S]*__ravajSmoothScrollTo = scrollNatively/);
  assert.match(smoothScroll, /behavior: options\?\.immediate \? "instant" : "auto"/);
  assert.match(globals, /html\.ravaj-smooth-scroll-active[\s\S]*scroll-behavior: auto[\s\S]*overscroll-behavior-y: none/);
  assert.match(scrollManager, /scrollPageTo\(0, pathname === "\/"\)/);
  assert.match(scrollManager, /__ravajSmoothScrollTo/);
  assert.match(header, /absolute inset-x-3 top-1 z-40 h-4/);
  assert.match(header, /aria-label="میزان پیمایش صفحه"/);
  assert.match(header, /right: 0[\s\S]*width: var\(--ravaj-scroll-progress-width\)/);
  assert.match(header, /border-radius: 9999px/);
  assert.match(header, /ravaj-scroll-progress-layer/);
  assert.doesNotMatch(header, /desktopScrollProgressTrackRef|mobileScrollProgressTrackRef/);
  assert.doesNotMatch(header, /animation-timeline: scroll/);
  assert.match(header, /"\/me"[\s\S]*"\/admin"[\s\S]*"\/creator"/);
});

test("offline page uses the real Rawag icon and accurate production copy", () => {
  const offline = read("app/offline/page.tsx");
  const worker = read("app/sw.js/route.ts");

  assert.match(offline, /ResilientImage/);
  assert.match(offline, /src="\/images\/brand\/pwa-512\.png"/);
  assert.match(offline, /فعلاً به رواج دسترسی نداریم/);
  assert.match(offline, /بارگذاری این صفحه به دلیل مشکل ارتباطی انجام نشد/);
  assert.match(offline, /تلاش دوباره/);
  assert.doesNotMatch(offline, /اتصال اینترنت برقرار نیست/);
  assert.doesNotMatch(offline, /مرورگر واقعاً نتواند/);
  assert.match(worker, /const VERSION = "rawag-public-v10"/);
  assert.match(worker, /request\.mode === "navigate" && acceptsHtml/);
});


test("header progress sits inside the complete header panel without a visible track", () => {
  const header = read("components/layout/Header.tsx");
  const smoothScroll = read("components/SmoothScroll.tsx");

  assert.match(header, /ravaj-header-panel[\s\S]*ravaj-scroll-progress-layer/);
  assert.match(header, /ravaj-scroll-progress-layer[\s\S]*absolute inset-x-3 top-1 z-40 h-4/);
  assert.match(header, /linear-gradient\([\s\S]*#c4b5fd[\s\S]*#9f7aea[\s\S]*#7c3aed[\s\S]*#5b21b6/);
  assert.match(header, /height: 4px[\s\S]*border-radius: 9999px/);
  assert.match(header, /--ravaj-scroll-progress-width[\s\S]*progress >= 0\.003/);
  assert.match(header, /inset 0 1px 0 rgba\(255, 255, 255, 0\.68\)/);
  assert.doesNotMatch(header, /ravaj-scroll-progress-fill::after/);
  assert.doesNotMatch(header, /transform: scaleX/);
  assert.doesNotMatch(header, /mix-blend-mode: screen/);
  assert.doesNotMatch(header, /desktopScrollProgressRef|mobileScrollProgressRef/);
  assert.match(smoothScroll, /Discard pending inertia immediately on direction reversal/);
  assert.match(smoothScroll, /DAMPING_AT_60_FPS/);
  assert.doesNotMatch(smoothScroll, /window\.scrollTo\(\{ top: renderedY/);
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


test("dashboard restores the classic Rawag overview while keeping native scroll", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const smoothScroll = read("components/SmoothScroll.tsx");

  assert.doesNotMatch(dashboard, /WorkspaceSwitcher/);
  assert.doesNotMatch(dashboard, /DashboardOverview/);
  assert.doesNotMatch(dashboard, /DASHBOARD_VIEW_TITLE/);
  assert.match(dashboard, /<WelcomeHero stats=\{realStats\}/);
  assert.match(dashboard, /<ForMeCompactActions \/>/);
  assert.match(dashboard, /<ForMeOverviewCards metrics=\{metrics\} \/>/);
  assert.match(dashboard, /<ForMeActivityFeed activity=\{activity\} \/>/);
  assert.match(dashboard, /<ForMeSidePanel \/>/);
  assert.match(dashboard, /aria-label="مشاهده اعلان‌ها"/);
  assert.match(dashboard, /<p className="text-xs font-bold text-slate-400">حساب من<\/p>/);
  assert.doesNotMatch(dashboard, /backdrop-filter: blur\(18px\)/);
  assert.doesNotMatch(dashboard, /will-change: transform, opacity/);
  assert.match(smoothScroll, /pathname === "\/me"/);
  assert.match(smoothScroll, /usesNativeDocumentScroll/);
});


test("all account pages use one shared classic dashboard chrome", () => {
  const page = read("app/(dashboard)/me/page.tsx");
  const shell = read("components/dashboard/DashboardShell.tsx");

  assert.match(page, /<MeDashboardClient[\s\S]*embedded/);
  assert.doesNotMatch(shell, /if \(pathname === "\/me"\) return <>{children}<\/>;/);
  assert.match(shell, /<SidebarContent/);
  assert.match(shell, /<DashboardTopbar/);
  assert.match(shell, /lg:pr-\[304px\]/);
  assert.match(shell, /ساخت جدید/);
  assert.match(shell, /aria-label="مشاهده اعلان‌ها"/);
  assert.match(shell, /aria-label="منوی پروفایل"/);
});


test("shared classic sidebar keeps free navigation and legacy utility motion with distinct tones", () => {
  const shell = read("components/dashboard/DashboardShell.tsx");

  assert.doesNotMatch(shell, /label: "ابزارهای رشد"/);
  assert.doesNotMatch(shell, /label: "رواج پلاس و اشتراک"/);
  assert.match(shell, /label: "هویت و نمایش عمومی"/);
  assert.match(shell, /label: "پروفایل‌های دنبال‌شده"/);
  assert.match(shell, /view: "followed-people"/);
  assert.doesNotMatch(shell, /label: "همکاران و دسترسی‌ها"/);
  assert.doesNotMatch(shell, /href: "\/me\/revenue\?view=promotions"/);
  assert.doesNotMatch(shell, /href: "\/me\/revenue\?view=pro"/);
  assert.match(shell, /href: "\/me\/workspaces\?view=identity"/);
  assert.doesNotMatch(shell, /href: "\/me\/workspaces\?view=members"/);
  assert.match(shell, /grid w-full grid-cols-2 gap-3/);
  assert.match(shell, /tone: "violet"/);
  assert.match(shell, /tone: "emerald"/);
  assert.match(shell, /tone: "amber"/);
  assert.match(shell, /dashboardUtilityWave_1\.65s_linear_infinite/);
  assert.match(shell, /dashboardUtilityCornerQuiver_1\.4s_ease-in-out_infinite/);
  assert.match(shell, /dashboardUtilityDotPulse_1\.45s_ease-in-out_infinite/);
  assert.match(shell, /bg-rose-50\/65/);
  assert.match(shell, /hover:bg-rose-100\/85/);
  assert.match(shell, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(shell, /searchParams\.get\("workspace"\)/);
  assert.match(shell, /url\.searchParams\.set\("workspace", workspaceId\)/);
});


test("dashboard main navigation preserves the legacy sidebar hover language", () => {
  const shell = read("components/dashboard/DashboardShell.tsx");

  assert.match(shell, /hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700/);
  assert.match(shell, /hover:shadow-\[0_10px_26px_rgba\(124,58,237,0\.08\)\]/);
  assert.match(shell, /before:inset-y-3 before:right-0 before:w-1/);
  assert.match(shell, /bg-violet-100 text-violet-700 shadow-\[0_12px_30px_rgba\(124,58,237,0\.14\)\]/);
  assert.match(shell, /group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700/);
  assert.match(shell, /hover:-translate-x-0\.5 hover:bg-violet-50 hover:text-violet-700/);
  assert.match(shell, /active\s*\? "bg-violet-700 text-white"/);
});
