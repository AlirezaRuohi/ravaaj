import assert from "node:assert/strict";
import test from "node:test";
import { callbackPayloadHash, deviceFingerprintFromRequest } from "./gateway-callback";

test("callback payload hash is stable for the same callback", () => {
  assert.equal(callbackPayloadHash({ authority: "A", status: "OK" }), callbackPayloadHash({ authority: "A", status: "OK" }));
  assert.notEqual(callbackPayloadHash({ authority: "A", status: "OK" }), callbackPayloadHash({ authority: "A", status: "NOK" }));
});

test("device fingerprint uses explicit device id when supplied", () => {
  const first = deviceFingerprintFromRequest(new Request("https://example.test", { headers: { "x-device-id": "device-1", "user-agent": "a" } }));
  const second = deviceFingerprintFromRequest(new Request("https://example.test", { headers: { "x-device-id": "device-1", "user-agent": "b" } }));
  assert.equal(first, second);
});


test("callback hash is stable across object key order", () => {
  assert.equal(callbackPayloadHash({ authority: "A", status: "OK" }), callbackPayloadHash({ status: "OK", authority: "A" }));
});
