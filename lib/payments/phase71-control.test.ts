import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { manualDeadline, manualReceiptAllowed, normalizePaymentControl,
  publicPaymentMethods, makeTestHash, testCodeMatches, maskCard } from "./phase71-control";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("phase 7.1 card transfer expires exactly after 15 minutes", () => {
  const start = new Date("2026-10-15T12:00:00.000Z");
  assert.equal(manualDeadline(start).toISOString(), "2026-10-15T12:15:00.000Z");
  assert.equal(manualReceiptAllowed(start, new Date("2026-10-15T12:14:59.000Z"), "pending_gateway"), true);
  assert.equal(manualReceiptAllowed(start, new Date("2026-10-15T12:15:01.000Z"), "pending_gateway"), false);
  assert.equal(manualReceiptAllowed(start, start, "success"), false);
});

test("phase 7.1 code never persists in plaintext and comparison is timing-safe", () => {
  const code = "Private-Rawag-Code-2026!";
  const hash = makeTestHash(code);
  assert.notEqual(hash, code);
  assert.equal(hash.includes(code), false);
  assert.equal(testCodeMatches(hash, code), true);
  assert.equal(testCodeMatches(hash, "wrong-Rawag-Code-2026!"), false);
  assert.equal(testCodeMatches(hash, ""), false);
  assert.equal(testCodeMatches(null, code), false);
  assert.equal(maskCard("6037991234567890"), "**** **** **** 7890");
});

test("phase 7.1 defaults to no methods even if config missing", () => {
  const c = normalizePaymentControl(null);
  assert.equal(c.manualEnabled, false);
  assert.equal(c.demoEnabled, false);
  const methods = publicPaymentMethods(c);
  assert.equal(methods.manual.enabled, false);
  assert.equal(methods.demo.enabled, false);
  assert.equal(methods.zarinpal.enabled, false);
  assert.equal(methods.behpardakht.enabled, false);
});

test("phase 7.1 admin mutations require RBAC and CSRF, never echo test code", () => {
  const route = read("../../app/api/admin/payment-methods/route.ts");
  assert.match(route, /hasPermission\(session, "settings.manage"\)/);
  assert.match(route, /isSameOriginMutation\(request\)/);
  assert.match(route, /expectedVersion/);
  assert.match(route, /makeTestHash/);
  assert.match(route, /appendAdminAudit/);
  assert.doesNotMatch(route, /testCodeHash: config\.testCodeHash/);
});

test("phase 7.1 manual receipt is private, bounded, owner-scoped and time-limited", () => {
  const route = read("../../app/api/me/revenue/plus-v2/payment-methods/receipt/route.ts");
  assert.match(route, /payment\.createdAt/);
  assert.match(route, /manualReceiptAllowed/);
  assert.match(route, /access: "private"/);
  assert.match(route, /receipt\.size > 2_000_000/);
  assert.match(route, /id: paymentId, userId/);
  assert.match(route, /FOR UPDATE/);
});
test("phase 7.1 bank approval requires independent trace and atomic grant", () => {
  const route = read("../../app/api/admin/manual-payments/route.ts");
  assert.match(route, /hasPermission\(session, "payments.update"\)/);
  assert.match(route, /pending_admin/);
  assert.match(route, /MANUAL-\$\{bankTrace\}/);
  assert.match(route, /verifyPlusV2Purchase/);
  assert.match(route, /plusV2Subscription\.create/);
  assert.match(route, /TransactionIsolationLevel\.ReadCommitted/);
  assert.match(route, /appendAdminAudit\(tx/);
  assert.match(route, /plusV2Price\.findUnique/);
  assert.match(route, /approvedPrice\.approvedAt/);
  assert.match(route, /Date\.parse\(meta\.submittedAt\)/);
  assert.match(route, /manual_bank_verified_activation/);
});
test("phase 7.1 expired pending manual requests cannot reappear as uploadable", () => {
  const route = read("../../app/api/me/revenue/plus-v2/payment-methods/route.ts");
  assert.match(route, /m.reviewStatus === "awaiting_receipt"/);
  assert.match(route, /Date.now\(\) > expiresAt.getTime\(\)/);
});

test("phase 7.1 old simulation cannot create unauthenticated successful financial records", () => {
  const route = read("../../app/api/payments/route.ts");
  assert.match(route, /LEGACY_DEMO_RETIRED/);
  const gateway = read("./gateways.ts");
  assert.match(gateway, /behpardakht/);
  assert.match(gateway, /demoEnabled/);
  assert.match(gateway, /implemented: false/);
});
