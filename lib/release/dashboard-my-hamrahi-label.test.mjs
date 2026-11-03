import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const get = (name) => readFileSync(name, "utf8");

test("owned campaigns are titled همراهی‌های من across the user dashboard", () => {
  const dashboard = get("app/(dashboard)/me/MeDashboardClient.tsx");
  const shell = get("components/dashboard/DashboardShell.tsx");
  const campaigns = get("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");

  assert.match(dashboard, /\{ id: "campaigns", title: "همراهی‌های من", icon: Rocket \}/);
  assert.match(dashboard, /campaigns: \{ label: "همراهی‌های من"/);
  assert.match(dashboard, /\{ title: "همراهی‌های من", value: metrics \? toFa\(metrics\.campaigns\)/);
  assert.match(dashboard, /href: "\/me\?view=campaigns"/);
  assert.match(shell, /\{ label: "همراهی‌های من", href: "\/me\?view=campaigns", view: "campaigns"/);
  assert.match(campaigns, /title="همراهی‌های من"/);
  assert.doesNotMatch(dashboard, /ایده‌ها و همراهی‌ها|همراهی‌های ساخته‌شده/);
  assert.doesNotMatch(shell, /همراهی‌های ساخته‌شده/);
  assert.doesNotMatch(campaigns, /title="همراهی‌های ساخته‌شده"/);
});
