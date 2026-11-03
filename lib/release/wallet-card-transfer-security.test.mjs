import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const get = (path) => readFileSync(path, "utf8");

test("wallet card-to-card cannot be treated as successful payment from browser receipt", () => {
  const start = get("app/api/me/wallet/card-to-card/route.ts");
  const upload = get("app/api/me/wallet/card-to-card/[id]/receipt/route.ts");
  const review = get("app/api/admin/card-to-card/[id]/review/route.ts");
  assert.match(start, /verifyWalletTopupAttemptToken/);
  assert.match(start, /CARD_TRANSFER_WINDOW_MS/);
  assert.match(start, /PaymentStatus.pending_gateway/);
  assert.match(start, /mock: false/);
  assert.doesNotMatch(start, /creditWalletTopup/);
  assert.match(upload, /requirePrivateBlobCommandOptions/);
  assert.match(upload, /status: "pending_review"/);
  assert.match(upload, /expiresAt: \{ gt: new Date\(\) \}/);
  assert.match(upload, /receiptHash: hash/);
  assert.doesNotMatch(upload, /creditWalletTopup/);
  assert.match(review, /data.bankChecked !== true/);
  assert.match(review, /bankReference/);
  assert.match(review, /finalizePaymentAttempt\(tx/);
  assert.match(review, /appendAdminAudit\(tx/);
  assert.match(review, /outcome: approval \? "success" : "failed"/);
  assert.match(review, /finalizePaymentAttempt\(tx/);
  assert.match(review, /status: "pending_review"/);
});

test("all financial mutations require origin, access control and anti-replay", () => {
  for (const path of [
    "app/api/me/wallet/card-to-card/route.ts",
    "app/api/me/wallet/card-to-card/[id]/receipt/route.ts",
    "app/api/admin/card-to-card/route.ts",
    "app/api/admin/card-to-card/[id]/review/route.ts",
  ]) {
    assert.match(get(path), /isSameOriginMutation\(request\)/);
  }
  assert.match(get("app/api/admin/card-to-card/[id]/review/route.ts"), /hasPermission\(admin/);
  assert.match(get("app/api/me/wallet/card-to-card/[id]/receipt/route.ts"), /row.userId !== userId/);
  assert.match(get("prisma/schema.prisma"), /bankReference\s+String\?\s+@unique/);
  assert.match(get("prisma/schema.prisma"), /receiptHash\s+String\?\s+@unique/);
  assert.match(get("lib/wallet/ledger-service.ts"), /idempotencyKey: \`wallet-topup:\$\{input.paymentId\}\`/);
});

test("wallet topup UI shows manual method, countdown, confirmation disclaimer and responsive layout", () => {
  const checkout = get("app/(checkout)/payment/gateway/GatewayClient.tsx");
  const page = get("app/(checkout)/payment/card-to-card/[id]/CardTransferClient.tsx");
  const wallet = get("app/(dashboard)/me/_components/WalletDashboardPanel.tsx");
  assert.match(checkout, /key: "card-to-card"/);
  assert.match(checkout, /selectedGateway === "card-to-card"/);
  assert.match(checkout, /isWalletTopup \? "mt-4 grid gap-4"/);
  assert.match(page, /Math\.ceil\(\(new Date\(transfer.expiresAt\)/);
  assert.match(page, /ارسال رسید به معنی تأیید واریز نیست/);
  assert.match(wallet, /پیگیری شارژهای کارت‌به‌کارت/);
});
