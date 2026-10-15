import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { normalizeDiscoverCategories, normalizeDiscoverBudget, accountDiscoverState, discoverV2Enabled, DiscoverV2Error } from "./plus-v2-discover";
import { getPlusV2Plan } from "./plus-v2-contract";
import { discoverNotificationNextCursor } from "./plus-v2-discover-notifications";
import { plusV2MonthlyQuotaWindow, isEffectiveV2Subscription, type PlusV2SubscriptionSnapshot } from "./plus-v2-access";

test("phase3 is disabled by default, and disabling hides all account benefits without touching DB", async () => {
  const before = process.env.RAWAG_PLUS_V2_DISCOVER_ENABLED;
  try {
    delete process.env.RAWAG_PLUS_V2_DISCOVER_ENABLED;
    assert.equal(discoverV2Enabled(), false);
    const state = await accountDiscoverState("no-database-call");
    assert.equal(state.account.adFree, false);
    assert.equal(state.account.prioritySupport, false);
    assert.equal(state.account.earlyPrivateMessages, false);
    assert.equal(state.quotaGrant, null);
  } finally {
    if (before === undefined) delete process.env.RAWAG_PLUS_V2_DISCOVER_ENABLED;
    else process.env.RAWAG_PLUS_V2_DISCOVER_ENABLED = before;
  }
});

test("peak alone includes ad-free; discover and growth do not include ad-free", () => {
  const discover = getPlusV2Plan("discover")!.account;
  const growth = getPlusV2Plan("growth")!.account;
  const peak = getPlusV2Plan("peak")!.account;
  assert.equal(discover.earlyPrivateMessages, true);
  assert.equal(discover.partnerOffers, true);
  assert.equal(discover.productSelectionRequestsPerMonth, 1);
  assert.equal(discover.personalNotifications, true);
  assert.equal(discover.adFree, false);
  assert.equal(discover.prioritySupport, true);
  assert.equal(growth.earlyPrivateMessages, false);
  assert.equal(growth.partnerOffers, false);
  assert.equal(growth.productSelectionRequestsPerMonth, 0);
  assert.equal(growth.personalNotifications, false);
  assert.equal(growth.adFree, false);
  assert.equal(growth.prioritySupport, true);
  assert.equal(peak.adFree, true);
  assert.deepEqual({ ...peak, adFree: false }, discover);
});

test("interests are bounded, normalized, and reject duplicates and malformed payloads", () => {
  assert.deepEqual(normalizeDiscoverCategories([" طراحی ", "هوش مصنوعی"]), ["طراحی", "هوش مصنوعی"]);
  for (const value of [null, "AI", Array.from({ length: 9 }, (_, i) => String(i)), ["AI", "ai"], [""]]) {
    assert.throws(() => normalizeDiscoverCategories(value), DiscoverV2Error);
  }
});

test("discover budget validation matches PostgreSQL Int capacity", () => {
  assert.equal(normalizeDiscoverBudget(null), null);
  assert.equal(normalizeDiscoverBudget(0), 0);
  assert.equal(normalizeDiscoverBudget(2_147_483_647), 2_147_483_647);
  for (const value of [-1, 2_147_483_648, 1_000_000_000_000, 12.5, "1000", Number.NaN]) {
    assert.throws(() => normalizeDiscoverBudget(value), DiscoverV2Error);
  }
});

test("notification pagination resumes at last processed subscriber after a deadline", () => {
  assert.equal(discoverNotificationNextCursor("user-1", 2, 20, true), "user-1");
  assert.equal(discoverNotificationNextCursor(null, 0, 20, true), null);
  assert.equal(discoverNotificationNextCursor("user-20", 20, 20, false), "user-20");
  assert.equal(discoverNotificationNextCursor("user-12", 12, 20, false), null);
});

test("monthly selection entitlement window is anchored to the paid subscription, not Gregorian month rollover", () => {
  const sub: PlusV2SubscriptionSnapshot = {
    id: "d", ownerUserId: "buyer", workspaceId: null, planKey: "discover", status: "active",
    billingCycle: "yearly", currentPeriodStart: new Date("2026-01-31T08:00:00Z"),
    currentPeriodEnd: new Date("2027-01-31T08:00:00Z"),
  };
  const now = new Date("2026-02-28T09:00:00Z");
  assert.equal(isEffectiveV2Subscription(sub, now), true);
  assert.equal(plusV2MonthlyQuotaWindow(sub, now)?.start.toISOString(), "2026-02-28T08:00:00.000Z");
  assert.equal(plusV2MonthlyQuotaWindow(sub, now)?.end.toISOString(), "2026-03-31T08:00:00.000Z");
});

test("private chat, redemptions, selection and notifications have atomic/permission checks", () => {
  const source = readFileSync(new URL("./plus-v2-discover.ts", import.meta.url), "utf8");
  const notifications = readFileSync(new URL("./plus-v2-discover-notifications.ts", import.meta.url), "utf8");
  const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../../prisma/migrations/20261012071000_plus_v2_phase3_discover/migration.sql", import.meta.url), "utf8");
  assert.ok(source.includes('RAWAG_PLUS_V2_DISCOVER_ENABLED === "true"'));
  assert.ok(source.includes("assertMaker(input.userId, thread.workspaceId)"));
  assert.ok(source.includes("maker_opt_out") || source.includes("MAKER_OPT_OUT"));
  assert.ok(source.includes("productId_buyerUserId"));
  assert.ok(source.includes("subscriptionId_windowStart"));
  assert.ok(source.includes('planKey: { in: ["discover", "peak"] }'));
  assert.ok(source.includes("rawag-discover-offer:"));
  assert.ok(source.includes("used: { lt: offer.capacity }"));
  assert.ok(source.includes('offer.status !== "approved"'));
  assert.ok(source.includes("validProductWorkspaces"));
  assert.ok(notifications.includes("notificationsOptIn: true"));
  assert.ok(notifications.includes("dedupeKey:"));
  assert.ok(notifications.includes("skipDuplicates: true"));
  assert.ok(migration.includes('CHECK ("capacity" > 0'));
  assert.match(schema, /model PlusV2PartnerOffer/);
  assert.match(schema, /model PlusV2ChatThread/);
});

test("private Discover database tables deny direct public API access by default", () => {
  const sql = readFileSync(new URL("../../prisma/migrations/20261012124500_plus_v2_phase3_private_tables_rls/migration.sql", import.meta.url), "utf8");
  for (const table of [
    "plus_v2_chat_settings", "plus_v2_chat_threads", "plus_v2_chat_messages",
    "plus_v2_partner_offers", "plus_v2_offer_redemptions", "plus_v2_selection_requests",
    "plus_v2_discover_preferences",
  ]) {
    assert.ok(sql.includes(`ALTER TABLE public."${table}" ENABLE ROW LEVEL SECURITY;`));
    assert.ok(sql.includes(`public."${table}"`));
  }
  assert.ok(sql.includes("REVOKE ALL PRIVILEGES"));
  assert.ok(sql.includes("'anon', 'authenticated'"));
});

test("sponsor feed uses one JSON conversion and guests get an ad-policy response", () => {
  const source = readFileSync(new URL("../../components/promotions/SponsoredProductsSection.tsx", import.meta.url), "utf8");
  const api = readFileSync(new URL("../../app/api/me/revenue/plus-v2/discover/route.ts", import.meta.url), "utf8");
  assert.ok(source.includes("policy?.adFree === false"));
  assert.ok(source.includes('fetch("/api/promotions/active")'));
  assert.equal(source.split('fetch("/api/promotions/active"').length, 2);
  assert.ok(api.includes("userId ? await accountDiscoverState(userId) : null"));
});

test("phase3 is wired into public product, admin review, member hub and existing once-daily maintenance", () => {
  const file = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  assert.ok(file("../../components/promotions/SponsoredProductsSection.tsx").includes("policy?.adFree === false"));
  assert.ok(file("../../lib/data/support.ts").includes('priorityTier'));
  assert.ok(file("../../app/products/[slug]/page.tsx").includes("<PlusV2EarlyChatPanel"));
  assert.ok(file("../../lib/maintenance/daily-maintenance.ts").includes("maintenance.plus-v2-discover-notifications"));
  assert.ok(file("../../app/api/admin/plus-v2/discover/route.ts").includes('hasPermission(session, "settings.manage")'));
  assert.ok(file("../../app/api/me/revenue/plus-v2/discover/route.ts").includes("isSameOriginMutation"));
  assert.ok(file("../../app/api/plus-v2/discover/chat/[slug]/route.ts").includes("rateLimitResponse"));
});

test("conversation authorizations follow current product ownership after a workspace transfer", () => {
  const source = readFileSync(new URL("./plus-v2-discover.ts", import.meta.url), "utf8");
  assert.ok(source.includes('setting.workspaceId !== product.ownerWorkspaceId'));
  assert.ok(source.includes('latest.workspaceId !== fresh.ownerWorkspaceId'));
  assert.ok(source.includes('ownerAtWrite.ownerWorkspaceId !== latest.workspaceId'));
  assert.ok(source.includes('currentProduct.ownerWorkspaceId !== thread.workspaceId'));
  assert.ok(source.includes('validProducts = await prisma.product.findMany'));
  assert.ok(source.includes('return threads.filter((row) => allowed.has(row.productId))'));
});
