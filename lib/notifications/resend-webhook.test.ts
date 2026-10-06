import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { nextResendDeliveryStatus, verifyResendWebhookSignature } from "@/lib/notifications/resend-webhook";

function signature(secret: Buffer, id: string, timestamp: string, body: string) {
  return crypto.createHmac("sha256", secret).update(`${id}.${timestamp}.${body}`).digest("base64");
}

test("Resend webhook verification accepts the exact raw body and rejects tampering", () => {
  const key = Buffer.from("phase5-webhook-test-key");
  const secret = `whsec_${key.toString("base64")}`;
  const now = 1_791_307_200_000;
  const timestamp = String(Math.floor(now / 1000));
  const id = "msg_phase5";
  const body = '{"type":"email.delivered","data":{"email_id":"em_1"}}';
  const header = `v1,${signature(key, id, timestamp, body)}`;
  assert.equal(verifyResendWebhookSignature({ rawBody: body, id, timestamp, signature: header, secret, now }), true);
  assert.equal(verifyResendWebhookSignature({ rawBody: body + " ", id, timestamp, signature: header, secret, now }), false);
  assert.equal(verifyResendWebhookSignature({ rawBody: body, id, timestamp: String(Number(timestamp) - 301), signature: header, secret, now }), false);
});

test("late Resend events do not downgrade terminal delivery state", () => {
  assert.equal(nextResendDeliveryStatus("delivered", "email.sent"), "delivered");
  assert.equal(nextResendDeliveryStatus("delivered", "email.failed"), "delivered");
  assert.equal(nextResendDeliveryStatus("unknown", "email.delivered"), "delivered");
  assert.equal(nextResendDeliveryStatus("delivered", "email.complained"), "complained");
  assert.equal(nextResendDeliveryStatus("accepted", "email.bounced"), "bounced");
});
