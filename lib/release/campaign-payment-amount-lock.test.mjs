import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("campaign checkout derives fixed box amounts from the server", () => {
  const campaignPage = [
    read("app/hamrahi/[slug]/page.tsx"),
    read("app/hamrahi/[slug]/HamrahiDetailClient.tsx"),
  ].join("\n");
  const checkoutRoute = read("app/api/hamrahi/[slug]/checkout/route.ts");
  const paymentRoute = read("app/api/payments/route.ts");

  assert.match(
    campaignPage,
    /\/payment\/gateway\?campaign=\$\{encodeURIComponent\(campaignSlug\)\}&reward=\$\{encodeURIComponent\(rewardId\)\}/,
  );
  assert.doesNotMatch(campaignPage, /payment\/gateway\?amount=/);
  assert.match(checkoutRoute, /amountEditable: false/);
  assert.match(paymentRoute, /if \(reward\.id === "open-support"\) \{\s*amount = reward\.amount;/);
  assert.match(paymentRoute, /amountLockedByTarget = true/);
  assert.match(paymentRoute, /amount !== currentOpenSupportMinimum/);
});

test("gateway checkout does not let users edit a selected campaign box amount", () => {
  const client = read("app/(checkout)/payment/gateway/GatewayClient.tsx");

  assert.doesNotMatch(client, /مبلغ این انتخاب از همان باکس همراهی خوانده شده و قابل تغییر نیست/);
  assert.doesNotMatch(client, /این هدیه .*به آدرس پستی نیاز ندارد/);
  assert.doesNotMatch(client, /تحویل این هدیه حضوری است/);
  assert.match(client, /campaignSlug && rewardInfo\?\.requiresShipping/);
  assert.doesNotMatch(client, /setVerifiedAmount\(digits/);
  assert.doesNotMatch(client, /مبلغ حمایت\s*<input/);
  assert.match(client, /campaignCheckoutLoading/);
});


test("open-support payments are accepted by the database fulfillment constraint", () => {
  const paymentRoute = read("app/api/payments/route.ts");
  const migration = read("prisma/migrations/20260725090000_expand_campaign_fulfillment_statuses/migration.sql");
  const client = read("app/(checkout)/payment/gateway/GatewayClient.tsx");

  assert.match(paymentRoute, /no_fulfillment_required/);
  assert.match(migration, /'no_fulfillment_required'/);
  assert.match(migration, /'ready_for_pickup'/);
  assert.match(migration, /'picked_up'/);
  assert.match(paymentRoute, /unexpected payment failure/);
  assert.match(paymentRoute, /requestId/);
  assert.match(client, /readJsonResponse/);
  assert.doesNotMatch(client, /const data = await res\.json\(\)/);
});
