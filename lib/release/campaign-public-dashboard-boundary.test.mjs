import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const fileUrl = (path) => new URL(`../../${path}`, import.meta.url);
const read = (path) => readFileSync(fileUrl(path), "utf8");
const readOptional = (path) => {
  const url = fileUrl(path);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
};
const readPublicDetail = () => [
  read("app/hamrahi/[slug]/page.tsx"),
  readOptional("app/hamrahi/[slug]/HamrahiDetailClient.tsx"),
].join("\n");

test("campaign public detail never renders creator management controls", () => {
  const publicDetail = readPublicDetail();
  assert.doesNotMatch(publicDetail, /<CampaignOwnerOperations/);
  assert.doesNotMatch(publicDetail, /<CampaignMediaManager/);
  assert.match(publicDetail, /<RoadmapSection slug=\{slug\} isOwner=\{false\}/);
  assert.match(publicDetail, /<UpdatesSection slug=\{slug\} isOwner=\{false\}/);
  assert.match(publicDetail, /<QuestionsSection[^>]*isOwner=\{false\}/);
  assert.match(publicDetail, /<CampaignDiscussions[^>]*isOwner=\{false\}/);
});

test("creator campaign operations live inside the user dashboard", () => {
  const dashboard = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const dashboardApi = read("app/api/me/campaigns/route.ts");
  const dashboardData = read("lib/data/my-campaigns.ts");
  assert.match(dashboard, /<CampaignOwnerOperations campaign=\{item\}/);
  assert.match(dashboard, /<CampaignMediaManager slug=\{item\.slug\}/);
  assert.match(dashboard, /<RoadmapSection slug=\{item\.slug\} isOwner/);
  assert.match(dashboard, /<QuestionsSection slug=\{item\.slug\} isOwner/);
  assert.match(dashboardApi, /getCreatorCampaignDashboardItems\(userId\)/);
  assert.match(dashboardData, /gallery:\s*campaign\.mediaItems\.map/);
});

test("campaign detail enables checkout when an eligible registered gateway exists", () => {
  const publicDetail = readPublicDetail();
  const detailApi = read("app/api/hamrahi/[slug]/route.ts");
  const gatewayApi = read("app/api/payment-gateways/route.ts");
  assert.match(publicDetail, /paymentGatewayAvailable/);
  assert.match(detailApi, /listAvailablePaymentGateways/);
  assert.match(detailApi, /paymentGatewayAvailable:\s*paymentGateways\.length > 0/);
  assert.match(gatewayApi, /campaignGatewayCanProcess|listAvailablePaymentGateways/);
});

test("creator campaigns support persistent grid and list views with dedicated management pages", () => {
  const dashboard = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const detailPage = read("app/(dashboard)/me/hamrahi/[slug]/page.tsx");
  const detailClient = read("app/(dashboard)/me/hamrahi/[slug]/CampaignManagementPageClient.tsx");
  const meDashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(dashboard, /type CampaignCollectionView = "grid" \| "list"/);
  assert.match(dashboard, /rawag:dashboard:campaign-view/);
  assert.match(dashboard, /window\.localStorage\.setItem\(CAMPAIGN_VIEW_STORAGE_KEY, nextView\)/);
  assert.match(dashboard, /aria-label="نمایش شبکه‌ای"/);
  assert.match(dashboard, /aria-label="نمایش خطی"/);
  assert.match(dashboard, /href=\{`\/me\/hamrahi\/\$\{encodeURIComponent\(c\.slug\)\}`\}/);
  assert.match(meDashboard, /`\/me\/hamrahi\/\$\{encodeURIComponent\(item\.slug\)\}`/);

  assert.match(detailPage, /getSessionUserId/);
  assert.match(detailPage, /getCreatorCampaignDashboardItem\(userId, slug\)/);
  assert.match(detailPage, /redirect\(`\/auth2\?next=/);
  assert.match(detailClient, /<CampaignManageDetail/);
  assert.match(detailClient, /view=hamrahi-submit&edit=/);
  assert.match(detailClient, /method: "DELETE"/);
});

test("creator campaign detail exposes ordered rewards and the essential management sections", () => {
  const dashboard = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const data = read("lib/data/my-campaigns.ts");

  assert.match(data, /rewardTiers:\s*\{[\s\S]*orderBy:\s*\{ sortOrder: "asc" \}/);
  assert.match(data, /rewards:\s*campaign\.rewardTiers\.map/);
  assert.match(data, /claimedCount:\s*reward\._count\.orders/);

  for (const sectionId of [
    "campaign-overview",
    "campaign-rewards",
    "campaign-orders-management",
    "campaign-media",
    "campaign-roadmap",
    "campaign-questions",
    "campaign-updates",
    "campaign-discussions",
  ]) {
    assert.match(dashboard, new RegExp(sectionId));
  }
  assert.match(dashboard, /جایگاه \{toFa\(index \+ 1\)\}/);
  assert.match(dashboard, /ظرفیت و انتخاب/);
  assert.match(dashboard, /دریافت همراهی/);
  assert.match(dashboard, /انتشار زمان‌بندی‌شده/);
});
