import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("Rawag Plus cards use scoped transform and color transitions without a discrete translate class", () => {
  const css = read("app/globals.css");
  const plans = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(css.includes(".rawag-plus-ui .rawag-plus-card"));
  assert.ok(css.includes("transform 300ms cubic-bezier"));
  assert.ok(css.includes("border-color 300ms"));
  assert.ok(css.includes("box-shadow 300ms"));
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce)"));
  assert.ok(plans.includes("rawag-plus-card"));
  assert.ok(plans.includes("rawag-plus-free-strip"));
  assert.ok(!plans.includes("hover:-translate-y"));
  assert.ok(!plans.includes("hover:scale-105"));
});

test("primary plan selection preserves selected plan term and workspace in payment", () => {
  const plans = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  const page = read("app/(dashboard)/me/plus/payment/page.tsx");
  const payment = read("app/(dashboard)/me/plus/payment/PaymentMethodV71Client.tsx");
  assert.ok(plans.includes("planKey="));
  assert.ok(plans.includes("termMonths="));
  assert.ok(plans.includes("addWorkspace("));
  assert.ok(page.includes("initialPlanKey={query.planKey}"));
  assert.ok(page.includes("initialTermMonths={query.termMonths}"));
  assert.ok(payment.includes("plans.some(p=>p.key===initialPlanKey)"));
  assert.ok(payment.includes("terms.includes(Number(initialTermMonths))"));
});

test("service selection retains service code and specialized growth kind", () => {
  const plans = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  const addons = read("app/(dashboard)/me/plus/addons/PlusV2AddonStoreClient.tsx");
  const growth = read("app/(dashboard)/me/plus/growth/GrowthServicesClient.tsx");
  assert.ok(plans.includes('"/me/plus/addons?code=" + encodeURIComponent(service.id)'));
  assert.ok(plans.includes("growthKinds[service.id]"));
  assert.ok(plans.includes("withProduct(action)"));
  assert.ok(plans.includes("url.searchParams.set(\"workspaceId\", id)"));
  assert.ok(addons.includes("item.id === initialCode"));
  assert.ok(addons.includes("PlusDetailsDialog"));
  assert.ok(growth.includes("ServiceProductPicker"));
  assert.ok(growth.includes("briefRequired"));
});

test("Rawag Plus dedicated pages avoid redundant cross-section link collections", () => {
  const usage = read("app/(dashboard)/me/plus/usage/PlusV2UsageClient.tsx");
  const subs = read("app/(dashboard)/me/plus/subscriptions/SubscriptionManagerClient.tsx");
  const discover = read("app/(dashboard)/me/plus/discover/PlusV2DiscoverClient.tsx");
  const growth = read("app/(dashboard)/me/plus/growth/GrowthServicesClient.tsx");
  const plans = read("app/(dashboard)/me/plus/PlusDashboardClient.tsx");
  assert.ok(!usage.includes('href="/pricing"'));
  assert.ok(!subs.includes('href="/pricing"'));
  assert.ok(!growth.includes('href="/me/plus/usage"'));
  assert.ok(!discover.includes('href="/me/plus/usage"'));
  assert.ok(!plans.includes('href="/me/revenue"'));
  assert.ok(!plans.includes('href="/pricing"'));
  assert.ok(plans.includes("rawag-plus-action"));
});
