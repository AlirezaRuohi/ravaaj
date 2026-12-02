import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("account settings expose four persistent accessible tabs", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const navigation = read("lib/notifications/dashboard-settings-navigation.ts");

  assert.match(navigation, /type AccountSettingsTab = "profile" \| "supplementary" \| "security" \| "activity"/);
  assert.match(panel, /پروفایل و نشانی/);
  assert.match(panel, /اطلاعات تکمیلی/);
  assert.match(panel, /account-settings-panel-supplementary/);
  assert.match(panel, /<OnboardingPanel[^>]+mode="settings"/);
  assert.match(panel, /امنیت و احراز/);
  assert.match(panel, /فعالیت اخیر/);
  assert.match(panel, /role="tablist"/);
  assert.match(panel, /role="tab"/);
  assert.match(panel, /role="tabpanel"/);
  assert.match(panel, /aria-selected=\{active\}/);
  assert.match(panel, /tabIndex=\{active \? 0 : -1\}/);
  assert.match(panel, /handleSettingsTabKeyDown/);
  assert.match(panel, /ArrowLeft/);
  assert.match(panel, /ArrowRight/);
  assert.match(panel, /sm:grid-cols-2 xl:grid-cols-4/);
  assert.match(navigation, /rawag-dashboard-account-settings-tab/);
  assert.match(panel, /try \{[\s\S]*localStorage\.getItem/);
  assert.match(panel, /try \{[\s\S]*localStorage\.setItem/);
  assert.doesNotMatch(panel, /account-settings-panel-notifications/);
  assert.doesNotMatch(panel, /NotificationSettingsV2Panel/);
  assert.doesNotMatch(panel, /id: "notifications"/);
});

test("recent account activity uses the real dashboard overview feed", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const activity = read("app/(dashboard)/me/_components/RecentAccountActivityPanel.tsx");

  assert.match(panel, /<RecentAccountActivityPanel \/>/);
  assert.match(activity, /useDashboardResource<OverviewPayload>\("\/api\/me\/overview"/);
  assert.match(read("lib/dashboard/client-request.ts"), /cache: method === "GET" \? "no-store"/);
  assert.match(activity, /جست‌وجو در فعالیت‌ها/);
  assert.match(activity, /پرداخت‌ها/);
  assert.match(activity, /گفت‌وگوها/);
  assert.match(activity, /اعلان‌ها/);
  assert.match(activity, /icon: List/);
  assert.match(activity, /icon: WalletCards/);
  assert.match(activity, /icon: BellRing/);
  assert.match(activity, /icon: Layers3/);
  assert.match(activity, /border-violet-700 bg-violet-700 text-white shadow-sm/);
  assert.match(activity, /border-slate-200 bg-slate-50 text-slate-600/);
  assert.match(activity, /group-hover:text-violet-700 group-hover:ring-violet-200/);
  assert.match(activity, /const ACTIVITY_PAGE_SIZE = 6/);
  assert.match(activity, /<Paginator/);
  assert.match(activity, /total=\{filteredActivity\.length\}/);
  assert.match(activity, /visibleActivity\.map/);
  assert.match(activity, /absolute bottom-10 right-9 top-10 z-0 w-px bg-slate-200/);
  assert.match(activity, /article[\s\S]*relative z-10[\s\S]*bg-white/);
  assert.doesNotMatch(activity, /bg-gradient-to-b from-violet-200 via-fuchsia-200 to-sky-200/);
  assert.doesNotMatch(activity, /border-emerald-600 bg-emerald-600|border-fuchsia-600 bg-fuchsia-600|border-sky-600 bg-sky-600/);
  assert.match(activity, /group-hover:ring-violet-50/);
  assert.ok(!activity.includes("hover:bg-violet-50/30"));
  assert.match(activity, /\/me\?view=payments&payment=/);
  assert.doesNotMatch(activity, /mockActivity|sampleActivity|فعالیت آزمایشی/);
});

test("creator verification can return the user to the profile tab", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");

  assert.match(panel, /selectSettingsTab\("profile"\)/);
  assert.match(panel, /profileSectionRef\.current\?\.scrollIntoView/);
});
