import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("supported campaign detail returns to the exact tracking state", async () => {
  const panel = await read("app/(dashboard)/me/_components/CampaignTrackingDashboardPanel.tsx");
  const page = await read("app/(dashboard)/me/campaign-tracking/[slug]/page.tsx");
  const client = await read("app/(dashboard)/me/campaign-tracking/[slug]/SupportedCampaignDetailClient.tsx");

  assert.match(panel, /trackingTab/);
  assert.match(panel, /trackingQuery/);
  assert.match(panel, /trackingView/);
  assert.match(panel, /trackingPage/);
  assert.match(panel, /returnTo=\$\{encodeURIComponent\(returnHref\)\}/);
  assert.match(panel, /returnStateRef = useRef<ReturnType<typeof readTrackingReturnState> \| null>\(null\)/);
  assert.match(panel, /returnStateRef\.current = returnState/);
  assert.doesNotMatch(panel, /useState\([^\n]*Ref\.current/);
  assert.match(page, /safeDashboardReturnHref/);
  assert.match(page, /url\.pathname !== "\/me"/);
  assert.match(page, /url\.searchParams\.get\("view"\) !== "campaign-tracking"/);
  assert.match(client, /href=\{returnHref\}/);
  assert.match(client, /بازگشت به پیگیری‌ها/);
  assert.doesNotMatch(client, /href="\/me"[^>]*>[^<]*داشبورد/);
});

test("message deep links wait for and scroll to the exact discussion on every public entity", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const helper = await read("lib/discussion-deep-link.ts");
  const product = await read("components/products/RavajProductDetailPage.tsx");
  const need = await read("app/needs/[slug]/NeedDetailsClient.tsx");
  const campaignPage = await read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
  const campaign = await read("components/hamrahi/CampaignCommunitySections.tsx");

  assert.match(dashboard, /\?discussion=\$\{encodeURIComponent\(discussionId\)\}#\$\{discussionAnchorId\(discussionId\)\}/);
  assert.match(helper, /readDiscussionDeepLinkId/);
  assert.match(helper, /maxAttempts \?\? 60/);
  assert.match(helper, /document\.getElementById\(targetId\)/);
  assert.match(helper, /target\.scrollIntoView/);
  assert.match(helper, /visualTopShift = Math\.max\(0, options\.visualTopShift \?\? 10\)/);
  assert.match(helper, /window\.scrollY \+ visualTopShift/);
  assert.match(helper, /getBoundingClientRect/);

  assert.match(product, /setActiveTab\("discussions"\)/);
  assert.match(product, /fetch\(`\/api\/products\/\$\{encodeURIComponent\(slug\)\}\/discussions\?discussion=/);
  assert.match(product, /scrollToDiscussionDeepLink\(highlightId\)/);
  assert.match(product, /discussionAnchorId\(discussion\.id\)/);

  assert.match(need, /highlightedDiscussion/);
  assert.match(need, /return \[\s*highlightedDiscussion,/);
  assert.match(need, /scrollToDiscussionDeepLink\(highlightDbId\)/);
  assert.match(need, /discussionAnchorId\(comment\.dbId\)/);

  assert.match(campaignPage, /readDiscussionDeepLinkId\(\)/);
  assert.match(campaignPage, /setActiveTab\("discussions"\)/);
  assert.match(campaign, /const pageLimit = deepLinkId \? 50 : 20/);
  assert.match(campaign, /pagesChecked < 8/);
  assert.match(campaign, /!collected\.some\(\(discussion\) => discussion\.id === deepLinkId\)/);
  assert.match(campaign, /scrollToDiscussionDeepLink\(highlightId\)/);
  assert.match(campaign, /discussionAnchorId\(discussion\.id\)/);
});

test("launch reminders keep one production explanation directly under the page title", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const route = await read("app/api/me/interactions/route.ts");
  const explanation = "وقتی محصول در زمان اعلام‌شده به‌صورت عمومی رونمایی شود، رواج یک پیامک شامل نام محصول و لینک صفحه آن برای شماره تأییدشده حساب تو می‌فرستد. این یادآوری فقط برای اطلاع‌رسانی است؛ رزرو، خرید یا تعهد پرداخت نیست و تا پیش از ارسال می‌توانی هر زمان آن را لغو کنی.";

  assert.match(dashboard, new RegExp(`title="یادآوری‌های لانچ"\\s+subtitle="${explanation}"`));
  assert.doesNotMatch(dashboard, /یادآوری لانچ دقیقاً چه کاری انجام می‌دهد؟/);
  assert.doesNotMatch(dashboard, /اعلان یک‌باره برای رونمایی‌های آینده/);
  assert.doesNotMatch(dashboard, /لغو رایگان یادآوری پیش از ارسال/);
  assert.doesNotMatch(dashboard, /subtitle="محصولاتی که برای زمان رونمایی آن‌ها پیامک یادآوری فعال کرده‌ای\."/);
  assert.match(dashboard, /reminder\.title/);
  assert.match(dashboard, /reminder\.launchAt/);
  assert.match(dashboard, /href=\{reminder\.href\}/);
  assert.match(route, /status: \{ in: \["active", "retry", "processing"\] \}/);
  assert.match(route, /prisma\.product\.findMany/);
  assert.match(route, /title: product\?\.title \?\? row\.launchKey/);
  assert.match(route, /launchAt,/);
});

test("dashboard sidebar uses the pwa 512 brand mark", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const asset = path.join(root, "public/images/brand/pwa-512.png");
  assert.match(dashboard, /src="\/images\/brand\/pwa-512\.png"/);
  assert.match(dashboard, /alt="نشان رواج"/);
  const stat = await fs.stat(asset);
  assert.ok(stat.size > 10_000);
});


test("settings, support and invite sidebar tiles use distinct selected card and icon palettes", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  assert.ok(dashboard.includes('<SidebarActionTile icon={Settings} title="تنظیمات" active={activeView === "account"} onClick={onSelectSettings} tone="violet" />'));
  assert.ok(dashboard.includes('<SidebarActionTile icon={LifeBuoy} title="پشتیبانی" active={activeView === "support"} onClick={onSelectTickets} tone="emerald"'));
  assert.ok(dashboard.includes('<SidebarActionTile icon={Share2} title="دعوت دوستان" active={activeView === "invite"} onClick={onSelectInvite} tone="orchid"'));
  for (const [tone, color] of [["violet", "violet"], ["emerald", "emerald"], ["orchid", "fuchsia"]]) {
    const start = dashboard.indexOf('  ' + tone + ': {', dashboard.indexOf('const sidebarActionTones:'));
    const end = dashboard.indexOf('  },', start);
    assert.ok(start >= 0 && end > start, tone + " palette missing");
    const palette = dashboard.slice(start, end);
    assert.ok(palette.includes('activeBg: "is-active border-' + color + (tone === "violet" ? '-200 bg-' + color + '-100' : '-100 bg-' + color + '-50') + ' text-' + color + '-800'), tone + " needs its own selected surface");
    assert.ok(palette.includes('activeIcon: "bg-' + color + '-200/80 text-' + color + '-800 ring-1 ring-' + color + '-200'), tone + " needs a matching selected icon");
    assert.ok(palette.includes('hover:bg-' + color + '-50/75'), tone + " needs a matching hover surface");
  }
  assert.ok(dashboard.includes('active={activeView === "support"}'), "support tile uses the active dashboard route");
  assert.ok(dashboard.includes('activeBg: "is-active border-emerald-100 bg-emerald-50 text-emerald-800'), "selected support card needs an emerald background");
  assert.ok(dashboard.includes('activeIcon: "bg-emerald-200/80 text-emerald-800'), "selected support icon needs emerald contrast");
  assert.ok(dashboard.includes('activeSurface: "#ecfdf5"'), "support surface must use an opaque green background");
  assert.ok(dashboard.includes('activeBorder: "#d1fae5"'), "support border must match the green background");
  assert.ok(dashboard.includes('activeSurface: "#fdf4ff"'), "invite surface must use its own opaque fuchsia background");
  assert.ok(dashboard.includes('activeSurface: "#ede9fe"'), "settings surface must use its own opaque violet background");
  const start = dashboard.indexOf("function SidebarActionTile({");
  const end = dashboard.indexOf("function WelcomeHero({", start);
  assert.ok(start >= 0 && end > start);
  const tile = dashboard.slice(start, end);
  assert.ok(tile.includes('aria-current={selected ? "page" : undefined}'));
  assert.ok(tile.includes('style={selected ? { backgroundColor: current.activeSurface, borderColor: current.activeBorder } : undefined}'), "selected cards must paint the entire tile, not only the icon");
  assert.ok(tile.includes('const selected = Boolean(active && !danger);'), "unselected and logout cards must not receive active backgrounds");
  assert.ok(tile.includes('selected\n            ? current.activeBg'));
  assert.ok(tile.includes(': selected ? current.activeIcon : cn(current.iconBg, current.iconText)'));
  assert.ok(tile.includes('cn("border-transparent bg-transparent", current.baseText'), "only inactive tiles use transparent backgrounds");
  assert.ok(tile.includes('const selected = Boolean(active && !danger);'));
});

test("dashboard shell resets document scroll when the route or dashboard view changes", async () => {
  const shell = await read("components/dashboard/DashboardShell.tsx");

  assert.match(shell, /useLayoutEffect/);
  assert.match(shell, /const navigationKey = `\$\{pathname\}::\$\{view\}`/);
  assert.match(shell, /const lastNavigationKeyRef = useRef\(navigationKey\)/);
  assert.match(shell, /lastNavigationKeyRef\.current === navigationKey/);
  assert.match(shell, /window\.scrollTo\(\{ top: 0, left: 0, behavior: "auto" \}\)/);
});
