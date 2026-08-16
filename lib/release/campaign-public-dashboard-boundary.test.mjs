import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const fileUrl = (path) => new URL(`../../${path}`, import.meta.url);
const read = (path) => readFileSync(fileUrl(path), "utf8");
const readOptional = (path) => {
  const url = fileUrl(path);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
};

function readPublicDetail() {
  const serverPage = read("app/hamrahi/[slug]/page.tsx");
  const clientPage = readOptional("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
  if (/HamrahiDetailClient/.test(serverPage)) {
    assert.ok(clientPage, "HamrahiDetailClient.tsx must exist when the server page delegates rendering to it");
  }
  return [serverPage, clientPage].join("\n");
}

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
  assert.match(dashboardApi, /getCreatorCampaignDashboardItems\(userId,\s*\{[\s\S]*workspaceId:/);
  assert.match(dashboardApi, /WorkspaceType\.personal/);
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
