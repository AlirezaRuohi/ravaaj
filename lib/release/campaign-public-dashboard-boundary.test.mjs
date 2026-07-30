import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("campaign public detail never renders creator management controls", () => {
  const publicDetail = [
    read("app/hamrahi/[slug]/page.tsx"),
    read("app/hamrahi/[slug]/HamrahiDetailClient.tsx"),
  ].join("\n");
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
  assert.match(dashboard, /<CampaignOwnerOperations campaign=\{item\}/);
  assert.match(dashboard, /<CampaignMediaManager slug=\{item\.slug\}/);
  assert.match(dashboard, /<RoadmapSection slug=\{item\.slug\} isOwner/);
  assert.match(dashboard, /<QuestionsSection slug=\{item\.slug\} isOwner/);
  assert.match(dashboardApi, /gallery:\s*campaign\.mediaItems\.map/);
});

test("campaign detail enables checkout when an eligible registered gateway exists", () => {
  const publicDetail = [
    read("app/hamrahi/[slug]/page.tsx"),
    read("app/hamrahi/[slug]/HamrahiDetailClient.tsx"),
  ].join("\n");
  const detailApi = read("app/api/hamrahi/[slug]/route.ts");
  const gatewayApi = read("app/api/payment-gateways/route.ts");
  assert.match(publicDetail, /paymentGatewayAvailable/);
  assert.match(detailApi, /listAvailablePaymentGateways/);
  assert.match(detailApi, /paymentGatewayAvailable:\s*paymentGateways\.length > 0/);
  assert.match(gatewayApi, /campaignGatewayCanProcess|listAvailablePaymentGateways/);
});
