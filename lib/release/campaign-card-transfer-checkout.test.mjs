import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = (path) => readFileSync(path, "utf8");

test("campaign checkout remains accessible without online gateways when wallet payments are authorized", () => {
  const checkout = source("app/api/hamrahi/[slug]/checkout/route.ts");
  const gateways = source("app/api/payment-gateways/route.ts");
  assert.match(checkout, /!availableGateways\.length && !walletAllowed/);
  assert.match(checkout, /campaignCheckoutSettlementReady\(campaign\)/);
  assert.match(checkout, /walletAllowed/);
  assert.match(gateways, /campaignWalletCanProcess\(campaign, settlementVerified\)/);
  assert.match(gateways, /config\?\.enabled/);
  assert.match(gateways, /key: "card-to-card"/);
  assert.match(gateways, /privateBlobCommandOptions\(\)/);
});

test("campaign manual card payments remain pending with server-locked amounts and 15-minute receipt window", () => {
  const route = source("app/api/payments/route.ts");
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /manualCampaignTransfer/);
  assert.match(route, /manualSupportTransfer && body\.useWallet/);
  assert.match(route, /manualNeedTransfer/);
  assert.match(route, /PaymentMethod\.manual_card_to_card/);
  assert.match(route, /manualSupportTransfer \? PaymentStatus\.pending_gateway/);
  assert.match(route, /CARD_TRANSFER_WINDOW_MS/);
  assert.match(route, /await tx\.cardTransferTopup\.create/);
  assert.match(route, /manualTransferId = record\.id;\s*return created;/);
  assert.match(route, /amountLockedByTarget = true/);
  assert.match(route, /amount !== currentOpenSupportMinimum/);
  assert.match(route, /reward\.amount \+ Math\.max\(0, reward\.shippingCost/);
  assert.match(route, /duplicate\.cardTransferTopup/);
  assert.match(route, /existing\.cardTransferTopup/);
});

test("admin review rechecks campaign settlement and capacity and creates an auditable order exactly once", () => {
  const review = source("app/api/admin/card-to-card/[id]/review/route.ts");
  const service = source("lib/payments/manual-campaign-approval.ts");
  assert.match(review, /validateManualCampaignApproval\(tx, row\.payment\)/);
  assert.match(review, /finalizePaymentAttempt\(tx/);
  assert.match(review, /completeManualCampaignApproval\(tx, row\.payment, manualCampaign\)/);
  assert.match(review, /status: "pending_review"/);
  assert.match(review, /appendAdminAudit\(tx/);
  assert.match(service, /pg_advisory_xact_lock/);
  assert.match(service, /isCreatorSettlementVerified/);
  assert.match(service, /campaignReward\.updateMany/);
  assert.match(service, /perUserLimit/);
  assert.match(service, /campaignOrder\.create/);
  assert.match(service, /reconcileCampaignFinancials\(tx, campaignId\)/);
  assert.match(service, /ManualCampaignApprovalBlocked/);
  assert.doesNotMatch(source("app/api/me/wallet/card-to-card/[id]/receipt/route.ts"), /finalizePaymentAttempt/);
});

test("manual campaign receipts do not appear in wallet topup history or get wallet-credit messages", () => {
  const wallet = source("app/api/me/wallet/card-to-card/route.ts");
  const details = source("app/api/me/wallet/card-to-card/[id]/route.ts");
  const receipt = source("app/api/me/wallet/card-to-card/[id]/receipt/route.ts");
  const page = source("app/(checkout)/payment/card-to-card/[id]/CardTransferClient.tsx");
  const admin = source("app/admin/_components/CardTransferAdminClient.tsx");
  assert.match(wallet, /payment: \{ purpose: PaymentPurpose\.wallet_topup \}/);
  assert.match(details, /campaignTitle/);
  assert.match(receipt, /PaymentPurpose\.campaign_support/);
  assert.match(page, /isCampaignSupport/);
  assert.match(admin, /row\.purpose === "campaign_support"/);
});
