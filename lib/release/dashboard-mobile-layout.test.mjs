import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("dashboard collection filters retain vertical decoration and edge padding on narrow screens", () => {
  const toolbar = source("app/(dashboard)/me/_components/DashboardCollectionUi.tsx");
  assert.match(toolbar, /aria-label="فیلتر فهرست"/);
  assert.match(toolbar, /overflow-x-auto overscroll-x-contain/);
  assert.match(toolbar, /px-3 pb-4 pt-4/);
  assert.match(toolbar, /whitespace-nowrap rounded-2xl/);
  assert.match(toolbar, /scroll-padding-inline:0\.75rem/);
});

test("user dashboard summary cards use two mobile columns without truncating important values", () => {
  const dashboard = source("app/(dashboard)/me/MeDashboardClient.tsx") + source("app/(dashboard)/me/_components/ProductManagementPanel.tsx") + source("app/(dashboard)/me/_components/DashboardShared.tsx");
  const campaigns = source("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  const overview = source("components/dashboard/DashboardOverview.tsx");
  assert.match(dashboard, /<section className="grid grid-cols-2 gap-2\.5 sm:gap-4">/);
  assert.match(dashboard, /<div className="grid grid-cols-2 gap-2\.5 sm:gap-3 xl:grid-cols-4">/);
  assert.match(dashboard, /<section className="grid grid-cols-2 gap-2\.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">/);
  assert.match(dashboard, /grid grid-cols-2 gap-2\.5 p-3 sm:gap-4 sm:p-5/);
  assert.match(campaigns, /<div className="grid grid-cols-2 gap-2\.5 sm:gap-3 xl:grid-cols-4">/);
  assert.match(overview, /<section className="grid grid-cols-2 gap-2\.5 md:grid-cols-3">/);
  assert.match(dashboard, /\[overflow-wrap:anywhere\]/);
});

test("needs and campaigns list cards defer dense desktop columns until wide screens", () => {
  const dashboard = source("app/(dashboard)/me/MeDashboardClient.tsx");
  const campaigns = source("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  assert.match(dashboard, /xl:grid-cols-\[130px_minmax\(0,1fr\)_150px\]/);
  assert.match(dashboard, /xl:h-full xl:min-h-\[132px\]/);
  assert.match(dashboard, /xl:flex-col xl:justify-center xl:border-r xl:border-t-0/);
  assert.match(campaigns, /xl:grid-cols-\[190px_minmax\(0,1fr\)_170px\]/);
  assert.match(campaigns, /xl:h-full xl:min-h-\[156px\]/);
});

test("admin product, need and campaign cards shrink safely and summary panels use two mobile columns", () => {
  const products = source("app/admin/_components/ProductAdminClient.tsx");
  const content = source("app/admin/_components/ContentAdminClient.tsx");
  const css = source("app/admin/admin.css");
  const shell = source("app/admin/_components/AdminShell.tsx");
  assert.match(products, /min-\[440px\]:flex-row/);
  assert.match(products, /min-\[440px\]:h-20 min-\[440px\]:w-20/);
  assert.match(products, /<div className="grid grid-cols-2 gap-2\.5 sm:gap-3 xl:grid-cols-4">/);
  assert.match(content, /sm:grid-cols-\[112px_minmax\(0,1fr\)\]/);
  assert.match(content, /grid grid-cols-2 gap-2\.5 sm:gap-3 md:grid-cols-4/);
  assert.match(content, /\[overflow-wrap:anywhere\]/);
  assert.match(css, /#admin-main \.grid > \*/);
  assert.match(css, /#admin-main :where\(pre\)/);
  assert.match(shell, /className="mx-auto w-full min-w-0 max-w-\[1520px\]/);
});
