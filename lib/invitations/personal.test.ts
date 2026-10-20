import test from "node:test";
import assert from "node:assert/strict";
import { newPersonalInvitationToken, parsePersonalInvitationInput, PERSONAL_INVITATION_TOKEN_RE } from "./personal";

const valid = {
  recipientName: "  مهندس رضایی  ",
  productName: " اپلیکیشن مدیریت مالی ",
  productUrl: "https://example.com/my-product",
};

test("Personal invitation accepts an unregistered recipient and HTTPS product", () => {
  const parsed = parsePersonalInvitationInput(valid);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.recipientName, "مهندس رضایی");
    assert.equal(parsed.data.productName, "اپلیکیشن مدیریت مالی");
    assert.equal(parsed.data.productUrl, "https://example.com/my-product");
  }
});

test("Personal invitation rejects non-HTTPS or credential-bearing product links", () => {
  for (const productUrl of ["javascript:alert(1)", "http://example.com", "https://name:password@example.com", "https://localhost:3000"]) {
    assert.equal(parsePersonalInvitationInput({ ...valid, productUrl }).ok, false, productUrl);
  }
});

test("Personal invitation requires sensible names and limits the product URL length", () => {
  assert.equal(parsePersonalInvitationInput({ ...valid, recipientName: " " }).ok, false);
  assert.equal(parsePersonalInvitationInput({ ...valid, productName: "x".repeat(141) }).ok, false);
  assert.equal(parsePersonalInvitationInput({ ...valid, productUrl: "https://example.com/" + "x".repeat(500) }).ok, false);
});

test("Personal invitation tokens are unpredictable-format, URL-safe and distinct", () => {
  const a = newPersonalInvitationToken();
  const b = newPersonalInvitationToken();
  assert.match(a, PERSONAL_INVITATION_TOKEN_RE);
  assert.match(b, PERSONAL_INVITATION_TOKEN_RE);
  assert.notEqual(a, b);
});
