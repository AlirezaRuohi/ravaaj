import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("shared dashboard has a single toast host outside the route-specific dashboard", () => {
  const layout = read("app/(dashboard)/me/layout.tsx");
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  assert.match(layout, /<DashboardToastHost\s*\/>/);
  assert.doesNotMatch(dashboard, /<DashboardToastHost\s*\/>/);
});

test("username gate is interactive and the locked editor is inert rather than merely blurred", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /inert=\{gated \|\| saving\}/);
  assert.match(editor, /ادامه به‌صورت پیش‌نویس خصوصی/);
  assert.match(editor, /profileTab/);
  assert.match(editor, /sessionStorage/);
  assert.match(editor, /ثبت نام کاربری/);
});

test("new portfolio contract has an additive backfill, public rendering and an explicit empty array rule", () => {
  const schema = read("prisma/schema.prisma");
  const sql = read("prisma/migrations/20261008021500_person_public_portfolio_links/migration.sql");
  const route = read("app/api/me/public-profile/route.ts");
  const page = read("app/people/[username]/page.tsx");
  assert.match(schema, /portfolioLinks\s+Json\?/);
  assert.match(sql, /ALTER TABLE "user_public_profiles" ADD COLUMN IF NOT EXISTS "portfolioLinks" JSONB/);
  assert.match(sql, /jsonb_build_array/);
  assert.match(route, /hasNewPortfolioContract/);
  assert.match(route, /parseStrictPublicPortfolioLinks/);
  assert.match(route, /portfolioLinks\[0\]\?\.url \?\? null/);
  assert.match(page, /person\.profile\.portfolioLinks\.map/);
});

test("support removal checks the resulting server state before mutating local cards", () => {
  const source = read("app/(dashboard)/me/_components/SupportsDashboardPanel.tsx");
  assert.match(source, /desiredState: false/);
  assert.match(source, /result\.active !== false/);
  assert.match(source, /await onDelete\?\.\(target\)/);
  assert.doesNotMatch(source, /\.catch\(\(\) => \{\}\)/);
});

test("owner-bound session drafts never restore across accounts", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  const api = read("app/api/me/public-profile/route.ts");
  assert.match(api, /userId: user\.id/);
  assert.match(editor, /"rawag-public-identity-draft:" \+ data\.userId/);
  assert.match(editor, /ownerIdRef\.current === data\.userId/);
  assert.match(editor, /preserveCurrent && sameOwner/);
  assert.match(editor, /24 \* 60 \* 60 \* 1000/);
});

test("PostgreSQL fixture covers migration and public visibility without mutating production", () => {
  const fixture = read("tests/integration/public-profile-portfolio-migration.test.ts");
  assert.match(fixture, /CREATE TEMP TABLE "user_public_profiles"/);
  assert.match(fixture, /ON COMMIT DROP/);
  assert.match(fixture, /for \(const statement of steps\)/);
  assert.match(fixture, /PublicProfileVisibility\.unlisted/);
  assert.match(fixture, /PublicProfileVisibility\.private/);
});

test("retry uses the current workspace key rather than a session draft storage key", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /const workspaceKey = new URLSearchParams\(window\.location\.search\)\.get\("workspace"\) \|\| "default"/);
  assert.match(editor, /void load\(workspaceKey\)\.catch/);
  assert.doesNotMatch(editor, /void load\(storageKey\)\.catch/);
});

test("dashboard toast preserves remaining visible time on hover and focus", () => {
  const source = read("components/dashboard/DashboardToast.tsx");
  assert.match(source, /timer\.remaining = Math\.max\(0, timer\.remaining - \(toastNow\(\) - timer\.startedAt\)\)/);
  assert.match(source, /timer\.startedAt = toastNow\(\)/);
});

test("campaign deletion waits for a successful response and preserves the correction modal on failure", () => {
  const source = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const operation = source.slice(source.indexOf("  const doDelete = async () =>"), source.indexOf("  const collected = campaigns.reduce"));
  assert.match(operation, /await fetchDashboardJson/);
  assert.match(operation, /setCampaigns\(\(items\) => items\.filter/);
  assert.ok(operation.indexOf("await fetchDashboardJson") < operation.indexOf("setCampaigns((items) => items.filter"));
  assert.match(operation, /setConfirmDel\(null\)/);
  assert.doesNotMatch(operation, /setTimeout/);
  assert.doesNotMatch(operation, /setCampaigns\(previousCampaigns\)/);
});

test("discussion requests in product and campaign management show server errors rather than silent catch", () => {
  for (const filename of [
    "app/(dashboard)/me/MeDashboardClient.tsx",
    "app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx",
  ]) {
    const source = read(filename);
    assert.match(source, /fetchDashboardJson/);
    assert.match(source, /title: "ارسال پاسخ ناموفق بود", description: error instanceof Error \? error\.message/);
    assert.match(source, /title: "حذف گفت‌وگو ناموفق بود", description: error instanceof Error \? error\.message/);
  }
});

test("access invites and membership changes surface explicit result without background GET toasts", () => {
  const source = read("components/workspaces/WorkspaceAccessManager.tsx");
  assert.match(source, /function notifyOperation/);
  assert.match(source, /showDashboardToast\(\{ type: result\.type/);
  assert.match(source, /await load\(\)/);
});

test("financial and export actions distinguish gateway redirect from paid order and report failures", () => {
  const wallet = read("app/(dashboard)/me/_components/WalletDashboardPanel.tsx");
  const revenue = read("app/(dashboard)/me/revenue/RevenueCenterClient.tsx");
  const dataExport = read("app/(dashboard)/me/_components/AccountDataExportPortal.tsx");
  assert.match(wallet, /شارژ کیف پول فقط پس از تأیید پرداخت/);
  assert.match(wallet, /شروع شارژ ناموفق بود/);
  assert.match(revenue, /پرداخت هنوز تأیید نشده است/);
  assert.match(revenue, /شروع سفارش ناموفق بود/);
  assert.match(dataExport, /دانلود اطلاعات آغاز شد/);
  assert.match(dataExport, /دانلود اطلاعات ناموفق بود/);
});

test("campaign and idea submission distinguish pending review from published status", () => {
  const campaign = read("components/creator/CampaignSubmitForm.tsx");
  const idea = read("components/creator/IdeaSubmitForm.tsx");
  assert.match(campaign, /همراهی ثبت شد و برای بررسی ارسال شد/);
  assert.match(idea, /ایده ثبت شد و برای بررسی ارسال شد/);
  assert.match(campaign, /data\.ok === false/);
  assert.match(idea, /data\.ok === false/);
});

test("campaign order updates and stop requests give truthful feedback", () => {
  const owner = read("components/hamrahi/CampaignOwnerOperations.tsx");
  assert.match(owner, /title: "درخواست توقف ثبت شد"/);
  assert.match(owner, /تصمیم نهایی هنوز اعلام نشده است/);
  assert.match(owner, /title: "ذخیره سفارش ناموفق بود"/);
});

test("ticket submission preserves the draft until server confirmation and close is not optimistic", () => {
  const source = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const start = source.indexOf("  const closeTicket = async (id: string)");
  const end = source.indexOf("  const faqItems = supportFaqItems", start);
  const operation = source.slice(start, end);
  assert.ok(operation.indexOf("await fetchDashboardJson") < operation.indexOf("setTickets((items) =>"));
  assert.match(operation, /title: "بستن تیکت ناموفق بود"/);
  assert.match(source, /title: "ثبت تیکت ناموفق بود"/);
  assert.match(source, /title: "ارسال پیام ناموفق بود"/);
  const imports = source.match(/import \{[^}]*fetchDashboardJson[^}]*\} from "@\/lib\/dashboard\/client-request"/g);
  assert.equal(imports?.length, 1);
});

test("notification read state changes only after HTTP and application success", () => {
  const source = read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const start = source.indexOf("  const markRead = async (id: string)");
  const end = source.indexOf("  const openNotification =", start);
  const single = source.slice(start, end);
  assert.ok(single.indexOf("if (!response.ok || result.ok === false)") < single.indexOf("applyReadState([id])"));
  const all = source.slice(source.indexOf("  const markAllRead = async () =>"));
  assert.ok(all.indexOf("if (!response.ok || result.ok === false)") < all.indexOf("applyReadState()"));
});
