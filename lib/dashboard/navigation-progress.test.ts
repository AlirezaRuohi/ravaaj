import assert from "node:assert/strict";
import test from "node:test";
import { navigationSkeleton } from "./navigation-skeleton";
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

test("each public destination selects its own skeleton and detail pages never share a generic placeholder", () => {
  const destinations = {
    "/": "home", "/products": "list", "/products/demo": "product-detail",
    "/needs": "needs-list", "/needs/demo": "need-detail",
    "/hamrahi": "campaigns", "/hamrahi/demo": "campaign-detail",
    "/blog": "blog-list", "/blog/demo": "article", "/services": "services",
    "/categories": "categories", "/search?q=demo": "search", "/weekly-discovery": "weekly",
  };
  for (const [path, kind] of Object.entries(destinations)) assert.equal(navigationSkeleton(new URL(path, origin))?.kind, kind);
  assert.equal(new Set(Object.values(destinations)).size, Object.keys(destinations).length);
  assert.equal(navigationSkeleton(new URL("/blog/", origin))?.kind, "blog-list");
  assert.equal(navigationSkeleton(new URL("/needs/submit", origin))?.kind, "need");
  assert.equal(navigationSkeleton(new URL("/me?view=product-submit", origin))?.kind, "product");
  assert.equal(navigationSkeleton(new URL("/me?view=hamrahi-submit", origin))?.kind, "campaign");
});
