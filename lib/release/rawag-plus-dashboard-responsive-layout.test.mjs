import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("Plus content matches dashboard header width without a nested max-width", () => {
  const shell = read("components/dashboard/DashboardShell.tsx");
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(shell.includes('max-w-[1560px] px-3 sm:top-4 sm:px-5 md:px-6 xl:px-8'));
  assert.ok(shell.includes('max-w-[1560px] min-w-0 px-3'));
  assert.ok(client.includes('className="rawag-plus-ui w-full min-w-0 space-y-5 pb-12'));
  assert.ok(!client.includes("max-w-[1120px]"));
  assert.ok(!client.includes("lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]"));
});

test("active free plan is separate and paid plan grid only contains discover growth peak", () => {
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(client.includes('const paidPlanKeys = ["discover", "growth", "peak"] as const'));
  assert.ok(client.includes('const freeActive = Boolean(access && subscriptions.length === 0)'));
  assert.ok(client.includes('freeActive ? ('));
  assert.ok(client.includes('پلن رایگان'));
  assert.ok(client.includes('grid min-w-0 gap-4 md:grid-cols-3'));
  assert.ok(!client.includes('ادامه با امکانات رایگان'));
  assert.ok(client.includes("planPrices.find"));
  assert.ok(client.includes("activeKeys.has(key)"));
  assert.ok(client.includes("price && access"));
  assert.ok(client.includes('قیمت تأیید نشده'));
});

test("service catalog has distinct filters/search/actions and no expanding inline details", () => {
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(client.includes("PLUS_ADDONS.filter"));
  assert.ok(client.includes("addonStates?.[item.id]?.visible === false"));
  assert.ok(client.includes("PLUS_ADDON_CATEGORIES.map"));
  assert.ok(client.includes('ref={searchRef}'));
  assert.ok(client.includes("addonPrices.filter"));
  assert.ok(client.includes("standaloneSaleEnabled"));
  assert.ok(client.includes("fulfillmentReady"));
  assert.ok(client.includes('setDetail({ type: "service", id: service.id })'));
  assert.ok(!client.includes('expandedService'));
});

test("plan and service descriptions use shared modal with keyboard focus management", () => {
  const client = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  const dialog = read("components/plus/PlusDetailsDialog.tsx");
  assert.ok(client.includes('type: "plan", key: "free"'));
  assert.ok(client.includes("PlusDetailsDialog"));
  assert.ok(dialog.includes("ModalPortal"));
  assert.ok(dialog.includes('role="dialog" aria-modal="true"'));
  assert.ok(dialog.includes('event.key === "Escape"'));
  assert.ok(dialog.includes('event.key !== "Tab"'));
  assert.ok(dialog.includes('returnFocus?.focus()'));
  assert.ok(dialog.includes("ravaj-connection-scroll"));
  assert.ok(dialog.includes("motion-reduce:animate-none"));
});

test("service orders prioritize status and use a collapsible optional request form", () => {
  const client = read("app/(dashboard)/me/services/ServiceOrdersClient.tsx");
  assert.ok(client.includes('showNewRequest'));
  assert.ok(client.includes('پیگیری خدمات'));
  assert.ok(client.indexOf('<section className={panel}>') < client.indexOf('id="plus-service-request-form"'));
  assert.ok(client.includes("ServiceProductPicker"));
  assert.ok(client.includes("درخواست خدمت جدید"));
});
