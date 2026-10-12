import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { PLUS_V2_PLANS } from "./plus-v2-contract";
import { isQuotaIncreaseBlocked, getEffectiveWorkspaceLimitsInTransaction, getWorkspaceStorageUsageInTransaction, assertV2PerContentMediaCapacityInTransaction, WorkspaceQuotaExceededError } from "./quotas";
import {
  normalizeV2FeedbackChoices, parseV2FeedbackEntry,
  validFeedbackTarget, PlusV2FeedbackError,
} from "./plus-v2-feedback";

test("V2 workspace member/storage/content limits are exact and account discover never upgrades a team", () => {
  for (const [key, members, content, storage] of [
    ["free", 1, 30, 500], ["discover", 1, 30, 500],
    ["growth", 3, 60, 1024], ["peak", 5, 90, 2048],
  ] as const) {
    assert.equal(PLUS_V2_PLANS[key].memberLimit, members);
    assert.equal(PLUS_V2_PLANS[key].mediaMiBPerContent, content);
    assert.equal(PLUS_V2_PLANS[key].workspaceStorageMiB, storage);
  }
});

test("downgrade is non-destructive: only an increase beyond capacity is blocked", () => {
  assert.equal(isQuotaIncreaseBlocked({ current: 6, next: 6, limit: 3 }), false);
  assert.equal(isQuotaIncreaseBlocked({ current: 6, next: 5, limit: 3 }), false);
  assert.equal(isQuotaIncreaseBlocked({ current: 6, next: 7, limit: 3 }), true);
  assert.equal(isQuotaIncreaseBlocked({ current: 2, next: 3, limit: 3 }), false);
  assert.equal(isQuotaIncreaseBlocked({ current: 3, next: 4, limit: 3 }), true);
});

test("one to four distinct reactions and only configured indices are accepted", () => {
  const choices = normalizeV2FeedbackChoices(["مفید", "ایده خوب", "نیاز دارم", "بیشتر توضیح بده"]);
  assert.equal(choices.length, 4);
  for (let size = 1; size <= 4; size += 1) {
    const subset = normalizeV2FeedbackChoices(choices.slice(0, size));
    assert.equal(subset.length, size);
    assert.equal(parseV2FeedbackEntry({ choiceIndex: size - 1 }, subset, false).choiceLabel, subset[size - 1]);
    assert.throws(() => parseV2FeedbackEntry({ choiceIndex: size }, subset, true), PlusV2FeedbackError);
  }
  assert.throws(() => normalizeV2FeedbackChoices([...choices, "گزینه پنجم"]), PlusV2FeedbackError);
  assert.deepEqual(parseV2FeedbackEntry({ choiceIndex: 2, message: "مناسب است" }, choices, true),
    { choiceIndex: 2, choiceLabel: "نیاز دارم", message: "مناسب است" });
  assert.deepEqual(parseV2FeedbackEntry({ message: "پیشنهاد دارم" }, choices, true),
    { choiceIndex: null, choiceLabel: null, message: "پیشنهاد دارم" });
  for (const value of [[], ["a","b","c"], ["تکرار", "تکرار", "اول", "آخر"]]) {
    assert.throws(() => normalizeV2FeedbackChoices(value), PlusV2FeedbackError);
  }
  assert.throws(() => parseV2FeedbackEntry({ choiceIndex: 4 }, choices, true), PlusV2FeedbackError);
  assert.throws(() => parseV2FeedbackEntry({ message: "ممنوع" }, choices, false), PlusV2FeedbackError);
  assert.throws(() => parseV2FeedbackEntry({}, choices, true), PlusV2FeedbackError);
  assert.equal(validFeedbackTarget("need"), true);
  assert.equal(validFeedbackTarget("campaign"), true);
  assert.equal(validFeedbackTarget("workspace"), false);
});

test("phase 2 quotas and feedback enforce server-side checks and remain gated until migration review", () => {
  const quotas = readFileSync(new URL("./quotas.ts", import.meta.url), "utf8");
  const media = readFileSync(new URL("../admin/media-management.ts", import.meta.url), "utf8");
  const feedback = readFileSync(new URL("./plus-v2-feedback.ts", import.meta.url), "utf8");
  const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../../prisma/migrations/20261012234500_plus_v2_phase2_feedback/migration.sql", import.meta.url), "utf8");
  assert.ok(quotas.includes('RAWAG_PLUS_V2_QUOTAS_ENABLED !== "true"'));
  assert.ok(quotas.includes("getManagingMemberUsageInTransaction"));
  assert.ok(quotas.includes("assertV2PerContentMediaCapacityInTransaction"));
  assert.ok(media.includes("assertV2PerContentMediaCapacityInTransaction(tx"));
  assert.ok(media.includes("rawag-workspace-storage:"));
  assert.ok(feedback.includes('RAWAG_PLUS_V2_FEATURES_ENABLED === "true"'));
  assert.ok(feedback.includes('target.status !== ReviewStatus.published'));
  assert.ok(feedback.includes("TransactionIsolationLevel.Serializable"));
  assert.ok(feedback.includes("rawag-v2-feedback:"));
  assert.ok(feedback.includes("configId_userId:"));
  assert.match(schema, /model PlusV2FeedbackConfig/);
  assert.match(schema, /model PlusV2FeedbackEntry/);
  assert.match(migration, /plus_v2_feedback_nonempty_check/);
});

test("authorized usage endpoint and advanced analytics preserve free and legacy users unless V2 gate is enabled", () => {
  const usage = readFileSync(new URL("../../app/api/me/revenue/plus-v2/usage/route.ts", import.meta.url), "utf8");
  const maker = readFileSync(new URL("../product-analytics/maker-access.ts", import.meta.url), "utf8");
  const badge = readFileSync(new URL("../public-profiles/plus-badge.ts", import.meta.url), "utf8");
  assert.ok(usage.includes("assertRevenueFinanceRole"));
  assert.ok(usage.includes("resolvePlusV2Access"));
  assert.ok(usage.includes("getWorkspaceQuotaUsage"));
  assert.ok(maker.includes('RAWAG_PLUS_V2_FEATURES_ENABLED === "true"'));
  assert.ok(badge.includes('RAWAG_PLUS_V2_FEATURES_ENABLED === "true"'));
});

test("V2 quota resolver reads live grant scopes, while the default switch preserves legacy rules", async () => {
  const before = process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
  let grant = "growth";
  const fake = {
    subscription: { findFirst: async () => null },
    plusV2Subscription: { findMany: async () => grant === "free" ? [] : [{ planKey: grant }] },
  } as unknown as Parameters<typeof getEffectiveWorkspaceLimitsInTransaction>[0];
  try {
    delete process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
    const legacy = await getEffectiveWorkspaceLimitsInTransaction(fake, "workspace-1");
    assert.equal(legacy.managingMembers, 2);
    process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = "true";
    let limits = await getEffectiveWorkspaceLimitsInTransaction(fake, "workspace-1");
    assert.equal(limits.managingMembers, 3);
    assert.equal(limits.workspaceStorageBytes, 1024 * 1024 * 1024);
    grant = "peak";
    limits = await getEffectiveWorkspaceLimitsInTransaction(fake, "workspace-1");
    assert.equal(limits.managingMembers, 5);
    assert.equal(limits.workspaceStorageBytes, 2048 * 1024 * 1024);
    grant = "free";
    limits = await getEffectiveWorkspaceLimitsInTransaction(fake, "workspace-1");
    assert.equal(limits.managingMembers, 1);
    assert.equal(limits.workspaceStorageBytes, 500 * 1024 * 1024);
  } finally {
    if (before === undefined) delete process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
    else process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = before;
  }
});

test("per-content capacity blocks new overages but never deletes or rejects unchanged downgraded media", async () => {
  const before = process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
  const MiB = 1024 * 1024;
  let used = 65 * MiB;
  const fake = {
    plusV2Subscription: { findMany: async () => [{ planKey: "growth" }] },
    mediaAsset: {
      aggregate: async () => ({ _sum: { size: used } }),
      findUnique: async () => null,
    },
  } as unknown as Parameters<typeof assertV2PerContentMediaCapacityInTransaction>[0];
  try {
    process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = "true";
    const stable = await assertV2PerContentMediaCapacityInTransaction(fake, {
      workspaceId: "w", ownerType: "product", ownerId: "p",
      nextAssetBytes: 0,
    });
    assert.equal(stable?.limit, 60 * MiB);
    assert.equal(stable?.used, 65 * MiB);
    await assert.rejects(
      assertV2PerContentMediaCapacityInTransaction(fake, {
        workspaceId: "w", ownerType: "product", ownerId: "p",
        nextAssetBytes: 2 * MiB,
      }),
      WorkspaceQuotaExceededError,
    );
    used = 55 * MiB;
    assert.equal((await assertV2PerContentMediaCapacityInTransaction(fake, {
      workspaceId: "w", ownerType: "product", ownerId: "p",
      nextAssetBytes: 5 * MiB,
    }))?.projected, 60 * MiB);
    assert.equal(await assertV2PerContentMediaCapacityInTransaction(fake, {
      workspaceId: "w", ownerType: "user", ownerId: "u", nextAssetBytes: 7 * MiB,
    }), null);
  } finally {
    if (before === undefined) delete process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
    else process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = before;
  }
});

test("legacy paid pro media capacity is not silently overwritten by a free V2 quota", async () => {
  const before = process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
  process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = "true";
  const fake = {
    plusV2Subscription: { findMany: async () => [] },
    subscription: { findFirst: async () => ({ plan: { key: "pro" } }) },
  } as unknown as Parameters<typeof assertV2PerContentMediaCapacityInTransaction>[0];
  try {
    const result = await assertV2PerContentMediaCapacityInTransaction(fake, {
      workspaceId: "legacy-pro-workspace", ownerType: "product", ownerId: "legacy",
      nextAssetBytes: 90 * 1024 * 1024,
    });
    assert.equal(result, null);
  } finally {
    if (before === undefined) delete process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
    else process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = before;
  }
});

test("workspace and per-content accounting include derivative video sizes without altering primary media size", () => {
  const quotasSource = readFileSync(new URL("./quotas.ts", import.meta.url), "utf8");
  const mediaSource = readFileSync(new URL("../admin/media-management.ts", import.meta.url), "utf8");
  const schemaSource = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  const migrationSource = readFileSync(new URL("../../prisma/migrations/20261012235000_plus_v2_media_variant_bytes/migration.sql", import.meta.url), "utf8");
  assert.ok(quotasSource.includes("_sum: { size: true, variantBytes: true }"));
  assert.ok(quotasSource.includes("previousAsset.size + previousAsset.variantBytes"));
  assert.ok(quotasSource.includes("previous.size + previous.variantBytes"));
  assert.ok(mediaSource.includes("variantBytes: (processed.poster?.size ?? 0) + (processed.thumbnail?.size ?? 0)"));
  assert.ok(mediaSource.includes("nextAssetBytes: assetData.size + assetData.variantBytes"));
  assert.ok(schemaSource.includes("variantBytes     Int                 @default(0)"));
  assert.ok(migrationSource.includes('ADD COLUMN "variantBytes" INTEGER NOT NULL DEFAULT 0'));
});

test("physical usage combines primary and generated variants, including at the content limit", async () => {
  const MiB = 1024 * 1024;
  const previous = process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
  const fake = {
    plusV2Subscription: { findMany: async () => [{ planKey: "growth" }] },
    mediaAsset: {
      aggregate: async () => ({ _sum: { size: 58 * MiB, variantBytes: 1 * MiB } }),
      findUnique: async () => null,
    },
  } as unknown as Parameters<typeof getWorkspaceStorageUsageInTransaction>[0];
  try {
    process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = "true";
    assert.equal(await getWorkspaceStorageUsageInTransaction(fake, "w"), 59 * MiB);
    assert.equal((await assertV2PerContentMediaCapacityInTransaction(fake, {
      workspaceId: "w", ownerType: "product", ownerId: "p", nextAssetBytes: MiB,
    }))?.projected, 60 * MiB);
    await assert.rejects(assertV2PerContentMediaCapacityInTransaction(fake, {
      workspaceId: "w", ownerType: "product", ownerId: "p", nextAssetBytes: 2 * MiB,
    }), WorkspaceQuotaExceededError);
  } finally {
    if (previous === undefined) delete process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED;
    else process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED = previous;
  }
});

