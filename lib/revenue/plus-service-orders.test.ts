import assert from "node:assert/strict";
import test from "node:test";
import { PLUS_ADDONS } from "./plus-v2-addons";
import { SERVICE_ORDER_FIELD_HINTS, SERVICE_ORDER_STATUSES, SERVICE_ORDER_TRANSITIONS, getServiceOrderAddon, mayTransitionServiceOrder, readServiceOrderData } from "./plus-service-orders";

test("all 18 services have a request hint and unique id", () => {
  assert.equal(PLUS_ADDONS.length, 18);
  assert.equal(new Set(PLUS_ADDONS.map((x) => x.id)).size, 18);
  for (const addon of PLUS_ADDONS) {
    assert.equal(getServiceOrderAddon(addon.id)?.title, addon.title);
    assert.ok(SERVICE_ORDER_FIELD_HINTS[addon.id]?.length > 15);
  }
});
test("status transitions are finite, one-way and terminal", () => {
  for (const status of SERVICE_ORDER_STATUSES) {
    for (const next of SERVICE_ORDER_TRANSITIONS[status]) {
      assert.ok(SERVICE_ORDER_STATUSES.includes(next));
      assert.equal(mayTransitionServiceOrder(status, next), true);
    }
    assert.equal(mayTransitionServiceOrder(status, status), false);
  }
  assert.deepEqual(SERVICE_ORDER_TRANSITIONS.completed, []);
  assert.deepEqual(SERVICE_ORDER_TRANSITIONS.rejected, []);
  assert.deepEqual(SERVICE_ORDER_TRANSITIONS.cancelled, []);
});
test("stored orders fail closed on unrecognized service or status", () => {
  const base = { serviceId: "ad-free", serviceTitle: "حذف تبلیغات", workspaceId: "w1", createdByUserId: "u1",
    description: "درخواست بررسی حذف تبلیغات", quantity: 1, referenceUrl: null, status: "submitted",
    adminNote: null, requestedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  assert.equal(readServiceOrderData(base)?.serviceTitle, "حذف تبلیغات");
  assert.equal(readServiceOrderData({ ...base, serviceId: "unknown" }), null);
  assert.equal(readServiceOrderData({ ...base, status: "paid" }), null);
  assert.equal(readServiceOrderData(null), null);
});
