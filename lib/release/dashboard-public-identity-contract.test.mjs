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

test("short dashboard success toasts use content-width layout without oversized progress bars", () => {
  const host = read("components/dashboard/DashboardToast.tsx");
  assert.match(host, /const compact = !toast\.description && !toast\.actionHref/);
  assert.match(host, /toast\.type !== "error" && toast\.type !== "warning"/);
  assert.ok(host.includes('w-fit max-w-[calc(100vw-1.5rem)]'));
  assert.ok(host.includes('w-full max-w-[420px]'));
  assert.ok(host.includes('compact ? "flex-none" : "flex-1"'));
  assert.ok(host.includes('compact ? "h-8 w-8" : "h-10 w-10"'));
  assert.ok(host.includes('toast.duration > 0 && !compact'));
  assert.ok(host.includes('onMouseEnter={() => pause(toast.id, "hover")}'));
  assert.ok(host.includes('onClick={() => dismiss(toast.id)}'));
  assert.match(host, /role=\{toast\.type === "error" \? "alert" : "status"\}/);
});

test("public profile bio has bounded height while preserving long text entry", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /<textarea value=\{profile\.bio\}/);
  assert.match(editor, /rows=\{5\} maxLength=\{1200\}/);
  assert.ok(editor.includes('className={cn("h-44 w-full min-w-0 resize-none overflow-y-auto')); 
  assert.match(editor, /aria-invalid=\{Boolean\(fieldErrors\.bio\)\}/);
  assert.doesNotMatch(editor, /min-w-0 resize-y/);
});

test("public profile keeps one preview and a compact publication control directly beneath it", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /پیش‌نمایش صفحه شخصی/);
  assert.doesNotMatch(editor, /پیش‌نمایش اثر هویت روی محتوا/);
  assert.doesNotMatch(editor, /IdentityImpactPreview/);
  assert.match(editor, /ref=\{previewRef\}/);
  const preview = editor.indexOf('پیش‌نمایش صفحه شخصی');
  const visibility = editor.indexOf('aria-label="انتشار و حریم خصوصی پروفایل"');
  assert.ok(preview >= 0 && visibility > preview, "compact publication control follows the personal preview");
  assert.match(editor, /aria-label="چه کسانی صفحه را ببینند\؟"/);
  assert.match(editor, /className="flex flex-col gap-2"/);
  assert.match(editor, /text="فقط خودت به صفحه دسترسی داری/);
  assert.match(editor, /text="هرکسی لینک را داشته باشد/);
  assert.match(editor, /text="برای همه قابل مشاهده و قابل یافتن در جستجو/);
});

test("complementary identity options toggle across the entire closed card", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  const start = editor.indexOf('<details className="group overflow-hidden');
  const summary = editor.indexOf('<summary className="flex min-h-16 w-full cursor-pointer', start);
  const content = editor.indexOf('<div className="space-y-3 border-t border-violet-100 px-5 pb-5 pt-4">', summary);
  const end = editor.indexOf("</details>", content);
  assert.ok(start >= 0 && start < summary && summary < content && content < end);
  assert.ok(editor.includes("[&::-webkit-details-marker]:hidden"), "hide default marker while preserving native keyboard toggle");
  assert.ok(editor.includes("group-open:rotate-180"), "arrow must reflect disclosure state");
  assert.ok(editor.includes("focus-visible:ring-inset focus-visible:ring-violet-200"), "entire header must expose a visible focus ring");
  assert.doesNotMatch(editor, /<details className="rounded-2xl border border-violet-100 bg-slate-50\/40 p-4">/);
});

test("organization identity editor does not render duplicate content-impact preview", () => {
  const editor = read("components/identity/WorkspaceIdentityEditor.tsx");
  assert.doesNotMatch(editor, /IdentityImpactPreview/);
  assert.ok(!editor.includes("xl:grid-cols-[minmax(0,1fr)_340px]"));
  assert.ok(editor.includes('className="mt-5 space-y-5"'));
  assert.match(editor, /اطلاعات عمومی منتشرکننده/);
  assert.match(editor, /پیش‌نمایش عمومی/);
  assert.ok(editor.includes("<textarea disabled={!canEdit}"));
});

test("username gate is interactive and the locked editor is inert rather than merely blurred", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /inert=\{gated \|\| saving\}/);
  assert.match(editor, /ادامه به‌صورت پیش‌نویس خصوصی/);
  assert.match(editor, /profileTab/);
  assert.match(editor, /sessionStorage/);
  assert.match(editor, /ثبت نام کاربری/);
  const wrapperIndex = editor.indexOf('className={cn("relative isolate min-w-0"');
  const editorIndex = editor.indexOf('<div inert={gated || saving}');
  const overlayIndex = editor.indexOf('aria-label="ثبت نام کاربری برای انتشار"');
  const teamIndex = editor.indexOf('<MyTeamMembershipsPanel />');
  assert.ok(wrapperIndex >= 0 && wrapperIndex < editorIndex, "locked editor must be inside overlay wrapper");
  assert.ok(editorIndex < overlayIndex && overlayIndex < teamIndex, "gate must render over locked editor, not above it");
  assert.match(editor, /absolute inset-0 z-20 flex items-center justify-center/);
  assert.ok(editor.includes("h-[34rem]"), "locked editor height must cover its gate");
  assert.ok(!editor.includes("max-h-[50vh]"), "old detached blur clipping must be removed");
});

test("compact visibility selector distinguishes saved state and unsaved choice without a second save action", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /savedVisibilityLabel/);
  assert.match(editor, /خصوصی \(منتشر نشده\)/);
  assert.match(editor, /اکنون: \{savedVisibilityLabel\}/);
  assert.match(editor, /profile\.visibility !== savedProfile\.visibility/);
  assert.match(editor, /این انتخاب هنوز اعمال نشده/);
  assert.match(editor, /role="group" aria-label="چه کسانی صفحه را ببینند\؟"/);
  assert.match(editor, /aria-pressed=\{active\}/);
  assert.equal((editor.match(/onClick=\{\(\) => void save\(\)\}/g) ?? []).length, 1, "the editor must have only one save button");
  assert.doesNotMatch(editor, /aria-label="وضعیت نمایش پروفایل"/);
  assert.doesNotMatch(editor, /منظور از انتشار چیست/);
});

test("identity page edits the current identity directly without redundant identity cards", () => {
  const page = read("app/(dashboard)/me/workspaces/page.tsx");
  assert.ok(!page.includes("<IndependentIdentityCreator />"));
  assert.doesNotMatch(page, /aria-label="هویت انتخاب‌شده"/);
  assert.doesNotMatch(page, /lg:grid-cols-2/);
  assert.ok(page.includes("<PublicProfileEditorClient embedded />"));
  assert.ok(page.includes("<WorkspaceIdentityEditor workspaceId={selected.id}"));
  assert.ok(page.includes("workspaces.length > 1"));
  assert.match(page, /aria-label="انتخاب هویت برای ویرایش"/);
  assert.ok(page.includes('aria-current={workspace.id === selected.id'));
  const switchIndex = page.indexOf('aria-label="انتخاب هویت برای ویرایش"');
  const editorIndex = page.indexOf('id="identity-editor"');
  assert.ok(switchIndex >= 0 && switchIndex < editorIndex);
  assert.ok(page.includes('selected.type === "organization"'));
  assert.ok(page.includes("<PublicTeamManager workspaceId={selected.id}"));
  assert.match(page, /<WorkspaceAccessManager/);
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
  assert.match(campaign, /data\?\.ok !== true/);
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
  assert.ok(start >= 0 && end > start, "single-mark action exists");
  const single = source.slice(start, end);
  const bulkStart = source.indexOf("  const markAllRead = async () =>");
  const bulkEnd = source.indexOf("  const handleInlineRead =", bulkStart);
  assert.ok(bulkStart >= 0 && bulkEnd > bulkStart, "bulk-mark action exists");
  const bulk = source.slice(bulkStart, bulkEnd);
  for (const [operation, update] of [
    [single, "applyReadState([id], result.unread)"],
    [bulk, "applyReadState(undefined, result.unread)"],
  ]) {
    const guard = operation.indexOf("if (!response.ok || result.ok !== true) throw");
    assert.ok(guard >= 0 && operation.indexOf(update) > guard, "positive HTTP and application acknowledgement precedes UI state change");
  }
});

test("campaign community owner operations keep state until server confirmation", () => {
  const source = read("components/hamrahi/CampaignCommunitySections.tsx");
  for (const area of ["RoadmapSection", "UpdatesSection", "QuestionsSection"]) {
    const start = source.indexOf("export function " + area);
    assert.notEqual(start, -1);
    const mutation = source.slice(start).split("  const remove = async (")[1]?.split("  return (")[0];
    assert.ok(mutation, area);
    assert.match(mutation, /await fetch/);
    assert.match(mutation, /if \(!response\.ok \|\| payload\.ok === false\)/);
    assert.ok(mutation.indexOf("if (!response.ok || payload.ok === false)") < mutation.indexOf("current.filter"));
    assert.match(mutation, /setBusy\(true\)/);
    assert.match(mutation, /showDashboardToast/);
  }
});

test("community sections preserve failed GET as an explicit retry instead of an empty list", () => {
  const source = read("components/hamrahi/CampaignCommunitySections.tsx");
  for (const area of ["RoadmapSection", "UpdatesSection", "QuestionsSection"]) {
    const start = source.indexOf("export function " + area);
    const block = source.slice(start, source.indexOf("export function ", start + 1));
    assert.match(block, /const \[loadError, setLoadError\]/);
    assert.match(block, /!response\.ok \|\| payload\.ok === false/);
    assert.match(block, /loadError \? <div role="alert"/);
    assert.match(block, /تلاش دوباره/);
  }
});

test("wallet and receipt reads distinguish a failed GET from real zero balances", () => {
  const wallet = read("app/(dashboard)/me/_components/WalletDashboardPanel.tsx");
  const receipts = read("app/(dashboard)/me/_components/WalletTransactionsReceiptPanel.tsx");
  assert.match(wallet, /loadError \? \(/);
  assert.match(wallet, /errorMessage: loadError/);
  assert.match(wallet, /walletResource\.reload\(\)/);
  assert.match(receipts, /error \? \(/);
  assert.match(receipts, /errorMessage: error/);
  assert.match(receipts, /resource\.reload\(\)/);
  assert.match(receipts, /role="alert"/);
});

test("campaign tracking and account activity reads preserve status and retry", () => {
  const tracking = read("app/(dashboard)/me/_components/CampaignTrackingDashboardPanel.tsx");
  const activity = read("app/(dashboard)/me/_components/RecentAccountActivityPanel.tsx");
  assert.match(tracking, /useDashboardResource<.*>\("\/api\/me\/campaign-tracking"/);
  assert.match(tracking, /errorMessage: loadError/);
  assert.match(tracking, /resource\.reload\(\)/);
  assert.match(tracking, /تلاش دوباره/);
  assert.match(activity, /errorMessage: error/);
  assert.match(read("lib/dashboard/client-request.ts"), /details\.message/);
  assert.doesNotMatch(activity, /setError\("فعالیت‌ها دریافت نشدند\. اتصال را بررسی کن/);
});

test("shipping address rejects short values before submit and provides a field error", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  assert.match(account, /id="account-shipping-address"/);
  assert.match(account, /id="account-postal-code"/);
  assert.match(account, /aria-invalid=\{Boolean\(form\.postalCode/);
  assert.match(account, /document\.getElementById\("account-postal-code"\)\?\.focus\(\)/);
  assert.match(account, /data\.ok === false \|\| !data\.user/);
});

test("campaign discussion edits, removal and likes wait for server confirmation", () => {
  const source = read("components/hamrahi/CampaignCommunitySections.tsx");
  const block = source.slice(source.indexOf("export function CampaignDiscussions("));
  for (const name of ["toggleLike", "saveEdit", "remove", "report", "toggleClosed"]) {
    const part = block.slice(block.indexOf("  const " + name + " = async"), block.indexOf("  };", block.indexOf("  const " + name + " = async")));
    assert.match(part, /await fetch/);
    assert.match(part, /!response\.ok \|\| payload\.ok === false/);
    assert.match(part, /showDashboardToast|setItems/);
  }
  const removal = block.slice(block.indexOf("  const remove = async"), block.indexOf("  const report = async"));
  assert.ok(removal.indexOf("if (!response.ok || payload.ok === false)") < removal.indexOf("current.filter"));
  assert.match(block, /loadError \? <div role="alert"/);
});

test("wallet statuses never treat an unknown or pending status as a completed payment", () => {
  const source = read("app/(dashboard)/me/_components/WalletTransactionsReceiptPanel.tsx");
  assert.match(source, /status === "completed" \|\| status === "success"/);
  assert.match(source, /return "وضعیت نامشخص"/);
  assert.match(source, /status === "pending" \|\| status === "pending_gateway"/);
});

test("campaign listing doesn't show zero metrics or false empty results on failed requests", () => {
  const source = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  assert.match(source, /errorMessage: loadError/);
  assert.match(source, /loadError \? <div role="alert"/);
  assert.match(source, /\{loading \? <CardGridSkeleton compact \/> : <DashboardMetricCards/);
  assert.match(source, /resource\.reload\(\)/);
  assert.match(source, /<ConfirmDeleteModal message=[\s\S]*busy=\{Boolean\(removing\)\}/);
  assert.match(source, /<ModalPortal onClose=\{\(\) => \{ if \(!busy\) onCancel\(\); \}\}>/);
});

test("need discussion manager preserves reply draft and keeps the delete action on HTTP failure", () => {
  const source = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const start = source.indexOf("function EntityDiscussionManager(");
  const block = source.slice(start, source.indexOf("\nfunction ", start + 1));
  assert.match(block, /fetchDashboardJson/);
  assert.match(block, /loadError \? \(/);
  assert.match(block, /تلاش دوباره/);
  assert.match(block, /title: "ارسال پاسخ ناموفق بود", description: error instanceof Error/);
  assert.match(block, /title: "حذف گفت‌وگو ناموفق بود", description: error instanceof Error/);
  const delStart = block.indexOf("  async function del(id: string)");
  const del = block.slice(delStart, block.indexOf("  return (", delStart));
  assert.ok(del.indexOf("await fetchDashboardJson") < del.indexOf("rows.filter"));
});
