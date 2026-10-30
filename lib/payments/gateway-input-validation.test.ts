import assert from "node:assert/strict";
import test from "node:test";
import { parsePaymentGatewayInput } from "./gateway-input-validation";

const validGateway = {
  key: "zarinpal-main",
  displayName: "زرین‌پال اصلی",
  provider: "zarinpal",
  mode: "sandbox",
  description: "درگاه آزمایشی",
  active: false,
  accessMode: "authenticated",
  sortOrder: 10,
  allowedUserIds: [],
};

test("accepts a valid inactive gateway and normalizes its technical key", () => {
  const result = parsePaymentGatewayInput({ ...validGateway, key: " ZARINPAL-MAIN " }, { idMode: "forbidden" });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.key, "zarinpal-main");
  assert.equal(result.data.sortOrder, 10);
});

test("accepts an active implemented demo gateway with a non-empty allowlist", () => {
  const result = parsePaymentGatewayInput({
    ...validGateway,
    key: "rawag-demo",
    provider: "demo",
    active: true,
    accessMode: "allowlist",
    allowedUserIds: ["user-1"],
  }, { idMode: "forbidden" });
  assert.equal(result.ok, true);
});

test("rejects malformed objects, arrays, unknown fields and incorrect id mode", () => {
  assert.equal(parsePaymentGatewayInput(null).ok, false);
  assert.equal(parsePaymentGatewayInput([]).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, extra: true }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, id: "gateway-1" }, { idMode: "forbidden" }).ok, false);
  assert.equal(parsePaymentGatewayInput(validGateway, { idMode: "required" }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, id: "gateway-1" }, { idMode: "required" }).ok, true);
});

test("rejects truncated, invalid and oversized technical keys instead of silently accepting them", () => {
  for (const key of ["ab", "a".repeat(41), "bad_key", "-bad", "bad key", "bad/route"]) {
    assert.equal(parsePaymentGatewayInput({ ...validGateway, key }).ok, false, key);
  }
});

test("rejects wrong provider, mode and access-mode values", () => {
  assert.equal(parsePaymentGatewayInput({ ...validGateway, provider: "unknown" }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, mode: "production" }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, mode: "live", provider: "demo" }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, accessMode: "everyone" }).ok, false);
});

test("rejects active unimplemented providers and active empty allowlists", () => {
  assert.equal(parsePaymentGatewayInput({ ...validGateway, active: true }).ok, false);
  assert.equal(parsePaymentGatewayInput({
    ...validGateway,
    key: "rawag-demo",
    provider: "demo",
    active: true,
    accessMode: "allowlist",
    allowedUserIds: [],
  }).ok, false);
});

test("requires strict booleans and bounded integer sort order", () => {
  for (const active of ["true", 1, null]) {
    assert.equal(parsePaymentGatewayInput({ ...validGateway, active }).ok, false);
  }
  for (const sortOrder of ["10", 1.5, -1, 10_001, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(parsePaymentGatewayInput({ ...validGateway, sortOrder }).ok, false);
  }
});

test("validates every allowlist member and rejects duplicates or excess entries", () => {
  assert.equal(parsePaymentGatewayInput({ ...validGateway, allowedUserIds: "user-1" }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, allowedUserIds: ["user-1", 2] }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, allowedUserIds: ["user-1", "user-1"] }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, allowedUserIds: ["x".repeat(81)] }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, allowedUserIds: Array.from({ length: 1001 }, (_, index) => "user-" + index) }).ok, false);
});

test("description must be text within the 500-character multiline limit", () => {
  assert.equal(parsePaymentGatewayInput({ ...validGateway, description: 12 }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, description: "x".repeat(501) }).ok, false);
  assert.equal(parsePaymentGatewayInput({ ...validGateway, description: "line one\nline two" }).ok, true);
});
