import "dotenv/config";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db/prisma";
import { getRawagRevenueConfig, RAWAG_PLUS_PLAN_KEY } from "../lib/revenue/plus-contract";

const production = process.argv.includes("--production");

const requiredMigrations = [
  "20260930023000_rawag_plus_gift_and_access_source",
  "20260930143000_rawag_plus_growth_tools",
];

const requiredColumns: Record<string, string[]> = {
  subscriptions: ["accessSource", "giftGrantId", "currentPeriodStart", "currentPeriodEnd"],
  plus_gift_grants: ["campaignKey", "canonicalUserId", "workspaceId", "status", "adminReason"],
  growth_feedback_forms: ["workspaceId", "productId", "status"],
  growth_feedback_responses: ["formId", "userId", "rating", "message"],
  performance_alert_rules: ["workspaceId", "productId", "status", "lastTriggeredAt"],
  product_special_offers: ["workspaceId", "productId", "startsAt", "endsAt", "status"],
};

type ColumnRow = { tableName: string; columnName: string };
type MigrationRow = { migrationName: string; finishedAt: Date | null; rolledBackAt: Date | null };
type CountRow = { count: bigint };

async function main() {
  const errors: string[] = [];
  const warnings: string[] = [];

  const columns = await prisma.$queryRaw<ColumnRow[]>(Prisma.sql`
    SELECT table_name AS "tableName", column_name AS "columnName"
    FROM information_schema.columns
    WHERE table_schema = current_schema()
  `);
  const actual = new Map<string, Set<string>>();
  for (const row of columns) {
    const set = actual.get(row.tableName) ?? new Set<string>();
    set.add(row.columnName);
    actual.set(row.tableName, set);
  }

  for (const [table, expected] of Object.entries(requiredColumns)) {
    const present = actual.get(table);
    if (!present) {
      errors.push(`missing table: ${table}`);
      continue;
    }
    for (const column of expected) {
      if (!present.has(column)) errors.push(`missing column: ${table}.${column}`);
    }
  }

  if (!actual.has("_prisma_migrations")) {
    errors.push("missing _prisma_migrations table");
  } else {
    const migrations = await prisma.$queryRaw<MigrationRow[]>(Prisma.sql`
      SELECT
        migration_name AS "migrationName",
        finished_at AS "finishedAt",
        rolled_back_at AS "rolledBackAt"
      FROM "_prisma_migrations"
      WHERE migration_name IN (
        '20260930023000_rawag_plus_gift_and_access_source',
        '20260930143000_rawag_plus_growth_tools'
      )
    `);
    const applied = new Set(
      migrations
        .filter((row) => row.finishedAt && !row.rolledBackAt)
        .map((row) => row.migrationName),
    );
    for (const migration of requiredMigrations) {
      if (!applied.has(migration)) errors.push(`migration not applied: ${migration}`);
    }

    const unfinished = await prisma.$queryRaw<Array<{ migrationName: string }>>(Prisma.sql`
      SELECT migration_name AS "migrationName"
      FROM "_prisma_migrations"
      WHERE finished_at IS NULL AND rolled_back_at IS NULL
    `);
    for (const row of unfinished) errors.push(`unfinished migration: ${row.migrationName}`);
  }

  const config = getRawagRevenueConfig();
  const rawGiftEnabled = process.env.RAWAG_PLUS_GIFT_ENABLED === "true";
  if (rawGiftEnabled && (!config.giftCampaign.valid || !config.giftCampaign.enabled)) {
    errors.push("RAWAG_PLUS_GIFT_ENABLED=true but campaign configuration is invalid");
  }

  const plusPlan = await prisma.plan.findUnique({
    where: { key: RAWAG_PLUS_PLAN_KEY },
    select: { id: true, active: true, monthlyPrice: true, yearlyPrice: true, currency: true },
  });

  if (production) {
    if (!plusPlan) {
      errors.push("production catalog is missing the pro/Rawag Plus plan");
    } else {
      if (!plusPlan.active) {
        if (config.plusSalesEnabled) errors.push("Plus sales are enabled but the pro plan is inactive");
        else warnings.push("Rawag Plus plan exists but is inactive");
      }
      if (config.plusSalesEnabled && plusPlan.monthlyPrice <= 0) {
        errors.push("Plus sales are enabled but monthlyPrice is not positive");
      }
      if (plusPlan.yearlyPrice > 0) {
        warnings.push("yearlyPrice is configured but new yearly sales remain intentionally disabled");
      }
      if (plusPlan.currency !== "IRT") {
        errors.push(`unexpected Plus currency: ${plusPlan.currency}`);
      }
    }
  }

  const contractReady =
    Object.entries(requiredColumns).every(([table, expected]) =>
      expected.every((column) => actual.get(table)?.has(column)),
    );

  let overlappingPeriods = 0;
  let unresolvedGiftReviews = 0;
  if (contractReady) {
    const [overlap] = await prisma.$queryRaw<CountRow[]>(Prisma.sql`
      SELECT count(*)::bigint AS "count"
      FROM "subscriptions" a
      JOIN "subscriptions" b
        ON a."workspaceId" = b."workspaceId"
       AND a."id" < b."id"
      JOIN "plans" pa ON pa."id" = a."planId"
      JOIN "plans" pb ON pb."id" = b."planId"
      WHERE pa."key" = 'pro'
        AND pb."key" = 'pro'
        AND a."status"::text IN ('active', 'trialing')
        AND b."status"::text IN ('active', 'trialing')
        AND a."currentPeriodEnd" > now()
        AND b."currentPeriodEnd" > now()
        AND a."currentPeriodStart" < b."currentPeriodEnd"
        AND b."currentPeriodStart" < a."currentPeriodEnd"
    `);
    overlappingPeriods = Number(overlap?.count ?? BigInt(0));

    const [review] = await prisma.$queryRaw<CountRow[]>(Prisma.sql`
      SELECT count(*)::bigint AS "count"
      FROM "plus_gift_grants"
      WHERE "status" IN ('needs_review', 'merged_duplicate')
    `);
    unresolvedGiftReviews = Number(review?.count ?? BigInt(0));
  }

  if (production && overlappingPeriods > 0) {
    errors.push(`overlapping active/trialing Plus periods detected: ${overlappingPeriods}`);
  }
  if (unresolvedGiftReviews > 0) {
    warnings.push(`unresolved Plus gift reviews: ${unresolvedGiftReviews}`);
  }
  if (production && !config.plusSalesEnabled) {
    warnings.push("RAWAG_PLUS_SALES_ENABLED is false; production sales remain fail-closed");
  }

  const report = {
    ok: errors.length === 0,
    mode: production ? "production" : "schema",
    requiredMigrations,
    plusPlan,
    salesEnabled: config.plusSalesEnabled,
    giftCampaign: {
      enabled: config.giftCampaign.enabled,
      valid: config.giftCampaign.valid,
      key: config.giftCampaign.key,
      startsAt: config.giftCampaign.startsAt,
      endsAt: config.giftCampaign.endsAt,
      giftDays: config.giftCampaign.giftDays,
    },
    overlappingPeriods,
    unresolvedGiftReviews,
    errors,
    warnings,
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("Rawag Plus release preflight failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
