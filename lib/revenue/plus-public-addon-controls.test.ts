import assert from "node:assert/strict";
import test from "node:test";
import { normalizeAddonControls, PLUS_ADDON_CHECKOUT_READY } from "./plus-public-addon-controls";

test("legacy public control records never imply product readiness or checkout", () => {
  assert.deepEqual(normalizeAddonControls(null), { visible: true, enabled: true, deliveryReady: false, orderable: false });
  assert.deepEqual(normalizeAddonControls({ visible: false, enabled: true }), { visible: false, enabled: true, deliveryReady: false, orderable: false });
});

test("marketing visibility and operational readiness are distinct states", () => {
  const state = normalizeAddonControls({ visible: true, enabled: false, deliveryReady: true, orderable: true });
  assert.deepEqual(state, { visible: true, enabled: false, deliveryReady: true, orderable: false });
});

test("checkout requires a separately validated checkout implementation", () => {
  assert.equal(PLUS_ADDON_CHECKOUT_READY, false);
  assert.equal(normalizeAddonControls({ visible: true, enabled: true, deliveryReady: true, orderable: true }).orderable, false);
});
