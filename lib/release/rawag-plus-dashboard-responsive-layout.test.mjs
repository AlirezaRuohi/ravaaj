import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("Rawag Plus layout uses a bounded width and a content-filled responsive overview", () => {
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(client.includes("max-w-[1120px]"));
  assert.ok(client.includes("lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]"));
  assert.ok(client.includes("sm:grid-cols-2"));
  assert.ok(client.includes('aria-label="دسترسی سریع رواج پلاس"'));
  assert.ok(client.includes('aria-label="فضای کاری"'));
  assert.ok(client.includes('aria-label="وضعیت اشتراک"'));
  assert.ok(!client.includes("max-w-[1320px]"));
});
test("Overview counts come from catalog and account entitlements rather than sample values", () => {
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(client.includes("fa(planKeys.length)"));
  assert.ok(client.includes("fa(PLUS_ADDONS.length)"));
  assert.ok(client.includes("PLUS_ADDONS.filter(service => includedService(service.id, access)).length"));
  assert.ok(client.includes("workspaceName"));
  assert.ok(client.includes("statusLabel"));
  assert.ok(client.includes("addonStates?.[item.id]?.visible === false"));
});
test("Overview preserves plan prices and all service cards without touching finance state", () => {
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(client.includes("PLUS_ADDONS.filter"));
  assert.ok(client.includes('"free", "discover", "growth", "peak"'));
  assert.ok(client.includes("planPrices.find"));
  assert.ok(client.includes("addonPrices.filter"));
  assert.ok(client.includes("fulfillmentReady"));
  assert.ok(client.includes("standaloneSaleEnabled"));
  assert.ok(client.includes("RawagSelect"));
});
