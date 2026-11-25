import assert from "node:assert/strict";
import test from "node:test";
import { clientDashboardDestination, isPageNavigation } from "./navigation-progress";

const origin = "https://ravaaj.test";

test("top progress excludes hash moves, dashboard tabs, downloads and other origins", () => {
  const current = new URL("/me?view=needs&workspace=a", origin);
  for (const value of ["/me?workspace=a&view=products", "#item", "/api/export", "https://other.test/products"]) {
    assert.equal(isPageNavigation(current, new URL(value, current)), false);
  }
  assert.equal(isPageNavigation(current, new URL("/me?workspace=b", origin)), true);
  assert.equal(isPageNavigation(current, new URL("/products", origin)), true);
});

test("client dashboard navigation preserves path, query and hash and guards auth and workspace boundaries", () => {
  const current = new URL("/me?workspace=a", origin);
  assert.equal(clientDashboardDestination(current, new URL("/products/demo?discussion=3#discussions", origin)), "/products/demo?discussion=3#discussions");
  assert.equal(clientDashboardDestination(current, new URL("/me/workspaces?view=identity&workspace=a", origin)), "/me/workspaces?view=identity&workspace=a");
  for (const value of ["/me?workspace=b", "/auth/logout", "/payment/gateway", "https://other.test/products"]) {
    assert.equal(clientDashboardDestination(current, new URL(value, origin)), null);
  }
});
