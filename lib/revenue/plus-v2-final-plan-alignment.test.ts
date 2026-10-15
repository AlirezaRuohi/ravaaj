import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { PLUS_V2_MONTHLY_PRICES_TOMAN, PLUS_V2_AD_FREE_ADDON_MONTHLY_TOMAN, PLUS_V2_PER_PURCHASE_SERVICES, PLUS_V2_PLANS } from "./plus-v2-contract";
import { growthIncludedQuotaWindow } from "./plus-v2-growth";
import type { PlusV2SubscriptionSnapshot } from "./plus-v2-access";
import { additionalAddonNeeded, includedAddonAllowance } from "./plus-v2-addon-policy";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("agreed one-month plan prices and ad-free standalone baseline are in toman", () => {
  assert.deepEqual(PLUS_V2_MONTHLY_PRICES_TOMAN, { discover: 198000, growth: 890000, peak: 1790000 });
  assert.equal(PLUS_V2_AD_FREE_ADDON_MONTHLY_TOMAN, 108000);
  assert.deepEqual(PLUS_V2_PER_PURCHASE_SERVICES, [
    "content-boost", "linkedin-introduction", "article-with-link", "launch-growth-review-session",
  ]);
});
test("ad-free is included only in Peak; other plans need a separately verified add-on", () => {
  assert.deepEqual(["free", "discover", "growth", "peak"].map((key) => PLUS_V2_PLANS[key as keyof typeof PLUS_V2_PLANS].account.adFree),
    [false, false, false, true]);
  assert.equal(includedAddonAllowance("ad-free", "discover", "free"), 0);
  assert.equal(includedAddonAllowance("ad-free", "growth", "growth"), 0);
  assert.equal(includedAddonAllowance("ad-free", "peak", "peak"), 1);
  assert.deepEqual(["free", "discover", "growth", "peak"].map((key) => PLUS_V2_PLANS[key as keyof typeof PLUS_V2_PLANS].memberLimit),
    [1,1,3,5]);
});
test("one-time growth allowances span purchased term even when it lasts three months", () => {
  const grant: PlusV2SubscriptionSnapshot = {
    id: "paid-term", ownerUserId: "owner", workspaceId: "workspace", planKey: "peak",
    status: "active", billingCycle: "monthly",
    currentPeriodStart: new Date("2026-10-15T00:00:00Z"), currentPeriodEnd: new Date("2027-01-15T00:00:00Z"),
  };
  const now = new Date("2026-12-20T00:00:00Z");
  for (const kind of ["boost", "linkedin", "article", "consultation"] as const) {
    assert.equal(growthIncludedQuotaWindow(kind, grant, now)?.start.toISOString(), "2026-10-15T00:00:00.000Z");
    assert.equal(growthIncludedQuotaWindow(kind, grant, now)?.end.toISOString(), "2027-01-15T00:00:00.000Z");
  }
  assert.equal(growthIncludedQuotaWindow("followers", grant, now)?.start.toISOString(), "2026-12-15T00:00:00.000Z");
  assert.equal(growthIncludedQuotaWindow("article", { ...grant, status: "canceled" }, now), null);
});
test("two requested add-on units cannot consume one free included unit without charging the balance", () => {
  assert.deepEqual(additionalAddonNeeded({ code: "content-boost", accountPlan: "free", workspacePlan: "growth",
    includedUsed: 0, requestedUnits: 2 }), { needed: true, unitsToBuy: 1, includedRemaining: 1 });
});
test("preview and admin never silently activate checkout or prices", () => {
  const publicPage = read("../../app/rawag-plus-preview/PlusStoreClient.tsx");
  const admin = read("../../app/admin/plus-v2/pricing/PricingAdminClient.tsx");
  assert.ok(publicPage.includes("PLUS_V2_MONTHLY_PRICES_TOMAN[tier.key]"));
  assert.ok(publicPage.includes("فروش هنوز فعال نیست"));
  assert.ok(admin.includes("PLUS_V2_AD_FREE_ADDON_MONTHLY_TOMAN"));
  assert.ok(admin.includes("بدون ثبت خودکار"));
  assert.ok(admin.includes("ravaj-connection-scroll"));
  assert.ok(!admin.includes("<select"));
  assert.ok(read("../../app/rawag-plus-preview/page.tsx").includes("index: false"));
});
