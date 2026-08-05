import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("dashboard collection controls share search tabs and persistent grid/list views", async () => {
  const controls = await read("app/(dashboard)/me/_components/DashboardCollectionUi.tsx");

  assert.match(controls, /export type DashboardCollectionView = "grid" \| "list"/);
  assert.match(controls, /export function usePersistentCollectionView/);
  assert.match(controls, /window\.localStorage\.getItem\(storageKey\)/);
  assert.match(controls, /window\.localStorage\.setItem\(storageKey, nextView\)/);
  assert.match(controls, /type="search"/);
  assert.match(controls, /role="tablist"/);
  assert.match(controls, /aria-pressed=\{view === "grid"\}/);
  assert.match(controls, /aria-pressed=\{view === "list"\}/);
  assert.match(controls, /title="نمایش شبکه‌ای"/);
  assert.match(controls, /title="نمایش خطی"/);
  assert.doesNotMatch(controls, />\s*شبکه‌ای\s*</);
  assert.doesNotMatch(controls, />\s*خطی\s*</);
  assert.doesNotMatch(controls, /view === "grid" \? "نمایش شبکه‌ای" : "نمایش خطی"/);
});

test("dashboard view toggles stay icon-only and expose hover titles", async () => {
  const controls = await read("app/(dashboard)/me/_components/DashboardCollectionUi.tsx");
  const campaigns = await read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");

  for (const source of [controls, campaigns]) {
    assert.match(source, /title="نمایش شبکه‌ای"/);
    assert.match(source, /title="نمایش خطی"/);
    assert.doesNotMatch(source, />\s*شبکه‌ای\s*</);
    assert.doesNotMatch(source, />\s*خطی\s*</);
  }
});

test("messages all tab merges discussions replies and liked items without grouped sections", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(dashboard, /type MessagesCollectionTab = "all" \| "discussions" \| "replies" \| "liked"/);
  assert.match(dashboard, /const allItems = useMemo<MessagesCollectionItem\[\]>/);
  assert.match(dashboard, /\.\.\.discussions\.map/);
  assert.match(dashboard, /\.\.\.myReplies\.map/);
  assert.match(dashboard, /\.\.\.liked\.map/);
  assert.match(dashboard, /activeTab !== "all"/);
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-messages-view"\)/);
  assert.match(dashboard, /searchPlaceholder="جست‌وجو در متن گفت‌وگو، پاسخ یا نام صفحه…"/);
  assert.match(dashboard, /\{ value: "all", label: "همه", count: allItems\.length \}/);
  assert.doesNotMatch(dashboard, /title="گفت‌وگوهای من"[^]*title="پاسخ‌های من"[^]*title="گفت‌وگوهای لایک‌شده"/);
});

test("campaign tracking offers all supported following and delivery tabs with search and view persistence", async () => {
  const tracking = await read("app/(dashboard)/me/_components/CampaignTrackingDashboardPanel.tsx");

  assert.match(tracking, /type CampaignTrackingTab = "all" \| "supported" \| "following" \| "delivery"/);
  assert.match(tracking, /usePersistentCollectionView\("rawag-supported-campaign-layout"\)/);
  assert.match(tracking, /searchPlaceholder="جست‌وجو در عنوان، سازنده، هدیه یا وضعیت همراهی…"/);
  assert.match(tracking, /\{ value: "all", label: "همه", count: list\.length \}/);
  assert.match(tracking, /\{ value: "supported", label: "حمایت‌شده"/);
  assert.match(tracking, /\{ value: "following", label: "دنبال‌شده"/);
  assert.match(tracking, /\{ value: "delivery", label: "هدیه در مسیر"/);
  assert.match(tracking, /if \(activeTab === "supported" && !campaign\.supported\) return false/);
  assert.match(tracking, /if \(activeTab === "following" && !campaign\.following\) return false/);
  assert.match(tracking, /if \(activeTab === "delivery" && !campaignHasDeliveryInProgress\(campaign\)\) return false/);
});

test("important dashboard lists use the shared collection controls", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-products-view"\)/);
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-needs-view"\)/);
  assert.match(dashboard, /storageKey="rawag-dashboard-saved-view"/);
  assert.match(dashboard, /storageKey="rawag-dashboard-following-view"/);
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-reminders-view"\)/);
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-support-tickets-view", "list"\)/);
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-rewards-view", "list"\)/);
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-payments-view", "list"\)/);
  assert.match(dashboard, /function InteractionDashboardPanel/);
  assert.match(dashboard, /تب «همه» تمام موارد را بدون گروه‌بندی نمایش می‌دهد/);
  assert.match(dashboard, /<DashboardCollectionToolbar/g);
  assert.match(dashboard, /type ProductCollectionTab = "all" \| "live" \| "review" \| "action"/);
  assert.match(dashboard, /type InteractionCollectionTab = "all" \| InteractionItem\["entityType"\]/);
});


test("supports all tab stays ungrouped and uses the shared collection controls", async () => {
  const supports = await read("app/(dashboard)/me/_components/SupportsDashboardPanel.tsx");

  assert.match(supports, /usePersistentCollectionView\("rawag-dashboard-supports-view"\)/);
  assert.match(supports, /<DashboardCollectionToolbar/);
  assert.match(supports, /searchPlaceholder="جست‌وجو در حمایت‌ها…"/);
  assert.match(supports, /filter !== "all" && item\.entityType !== filter/);
  assert.match(supports, /تب «همه» تمام موارد را بدون دسته‌بندی جداگانه نمایش می‌دهد/);
  assert.doesNotMatch(supports, /title="همراهی‌های حمایت‌شده"/);
  assert.doesNotMatch(supports, /title="محصولات حمایت‌شده"/);
  assert.doesNotMatch(supports, /title="نیازهای حمایت‌شده"/);
});
