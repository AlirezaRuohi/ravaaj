import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 5 Revenue Center keeps entitlement and finance loads independent", async () => {
  const client = await read("app/(dashboard)/me/revenue/RevenueCenterClient.tsx");

  assert.match(client, /key: "entitlements"/);
  assert.match(client, /key: "subscriptions"/);
  assert.match(client, /endpoints\.map/);
  assert.match(client, /setErrors\(\(current\)/);
  assert.match(client, /errors\.subscriptions\.status === 403/);
  assert.match(client, /مدیریت مالی در دسترس نقش فعلی نیست/);
  assert.doesNotMatch(client, /publishedProducts:\s*0/);
  assert.doesNotMatch(client, /searchParams\.get\(["']success["']\)/);
});

test("phase 5 APIs scope every private Revenue Center read to the selected workspace", async () => {
  for (const file of [
    "app/api/me/revenue/overview/route.ts",
    "app/api/me/revenue/promotions/route.ts",
    "app/api/me/revenue/subscriptions/route.ts",
    "app/api/me/revenue/insights/route.ts",
    "app/api/me/revenue/entitlements/route.ts",
  ]) {
    const source = await read(file);
    assert.match(source, /requestedRevenueWorkspaceId/);
    assert.match(source, /resolveRevenueWorkspaceMembership/);
  }

  const subscriptions = await read("app/api/me/revenue/subscriptions/route.ts");
  assert.match(subscriptions, /assertRevenueFinanceRole/);
  assert.match(subscriptions, /lastEnded/);
  assert.match(subscriptions, /giftReview/);
  assert.match(subscriptions, /resolveRevenueSubscriptionUiState/);

  const entitlements = await read("app/api/me/revenue/entitlements/route.ts");
  assert.match(entitlements, /revenueRoleSummary/);
  assert.match(entitlements, /buildRevenuePlanCatalog/);
});

test("phase 5 checkout pins commercial payment to the chosen workspace", async () => {
  const gatewayPage = await read("app/(checkout)/payment/gateway/page.tsx");
  const gateway = await read("app/(checkout)/payment/gateway/GatewayClient.tsx");
  const checkout = await read("app/api/me/revenue/checkout/route.ts");
  const payments = await read("app/api/payments/route.ts");

  assert.match(gatewayPage, /workspace: firstValue\(params\.workspace/);
  assert.match(gateway, /workspaceId: isRevenuePurchase \? workspaceId/);
  assert.match(gateway, /query\.set\("workspaceId", workspaceId\)/);
  assert.match(checkout, /search\.get\("workspaceId"\)/);
  assert.match(checkout, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
  assert.match(payments, /workspaceId\?: string/);
  assert.match(payments, /getWorkspaceMembership\(userId, requestedWorkspaceId\)/);
});

test("phase 5 purchase CTA and comparison use server-provided catalog readiness", async () => {
  const client = await read("app/(dashboard)/me/revenue/RevenueCenterClient.tsx");
  const contract = await read("lib/revenue/revenue-center.ts");

  assert.match(client, /plan\.saleAllowed/);
  assert.match(client, /plan\.monthlyPrice/);
  assert.match(client, /canManageFinance/);
  assert.match(client, /cycle=monthly/);
  assert.match(contract, /REVENUE_CENTER_ENTITLEMENT_KEYS/);
  assert.match(contract, /getPlanLimits\(key\)/);
  assert.doesNotMatch(client, /yearlyPrice/);
});
