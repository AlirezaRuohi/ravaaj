import assert from "node:assert/strict";
import test from "node:test";
import { assessProductAnalyticsTraffic } from "./traffic-quality";

function inspect(headers: Record<string, string>) {
  return assessProductAnalyticsTraffic(new Headers(headers));
}

test("blocks explicit crawlers and automated HTTP clients", () => {
  assert.equal(inspect({ "user-agent": "Googlebot/2.1" }).blockReason, "known_bot");
  assert.equal(inspect({ "user-agent": "curl/8.6.0" }).blockReason, "automation_client");
  assert.equal(inspect({ "user-agent": "HeadlessChrome/121" }).blockReason, "automation_client");
});

test("does not block normal visitors on the absence of one browser header", () => {
  const result = inspect({ "user-agent": "Mozilla/5.0 (Mobile) Safari/605.1" });
  assert.equal(result.blockReason, null);
  assert.ok(result.signals.includes("language_header_missing"));
  assert.ok(result.signals.includes("origin_header_missing"));
});

test("preserves low-confidence evidence as non-identifying audit signals", () => {
  const result = inspect({
    "user-agent": "Mozilla/5.0 Chrome/126.0",
    "origin": "https://www.ravaaj.ir",
    "accept-language": "fa-IR",
    "sec-fetch-site": "same-origin",
  });
  assert.equal(result.blockReason, null);
  assert.deepEqual(result.signals, []);
});
