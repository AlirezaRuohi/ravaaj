import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db/prisma";

type ColumnRow = {
  tableName: string;
  columnName: string;
};



type EnumValueRow = {
  enumName: string;
  enumValue: string;
};

type ArchitectureStats = {
  usersWithoutPersonalWorkspace: bigint;
  usersWithoutOwnerMembership: bigint;
  productsWithoutWorkspace: bigint;
  needsWithoutWorkspace: bigint;
  campaignsWithoutWorkspace: bigint;
  creatorsWithoutWorkspace: bigint;
  paymentsWithoutBillingWorkspace: bigint;
  campaignsWithLegacyFeeOnly: bigint;
};

const REQUIRED_ENUM_VALUES: Record<string, string[]> = {
  PaymentPurpose: ["promotion_purchase", "subscription_payment", "b2b_purchase"],
  WorkspaceType: ["personal", "organization"],
  WorkspaceStatus: ["active", "suspended", "archived"],
  WorkspaceMemberRole: ["owner", "admin", "content", "finance"],
  OrganizationType: ["startup", "company", "brand", "team", "other"],
  VerificationStatus: ["unverified", "pending", "verified", "rejected"],
  PromotionStatus: ["draft", "pending_payment", "scheduled", "active", "completed", "canceled", "failed"],
  SubscriptionStatus: ["trialing", "active", "past_due", "canceled", "expired"],
  BillingCycle: ["monthly", "yearly"],
};

type MigrationIssue = {
  migrationName: string;
  startedAt: Date;
  finishedAt: Date | null;
  rolledBackAt: Date | null;
  logs: string | null;
};

const ZERO_BIGINT = BigInt(0);

function expectedRuntimeContract() {
  return Prisma.dmmf.datamodel.models.map((model) => ({
    model: model.name,
    table: model.dbName ?? model.name,
    columns: model.fields
      .filter((field) => field.kind === "scalar" || field.kind === "enum")
      .map((field) => field.dbName ?? field.name),
  }));
}

async function main() {
  const contract = expectedRuntimeContract();
  const rows = await prisma.$queryRaw<ColumnRow[]>(Prisma.sql`
    SELECT table_name AS "tableName", column_name AS "columnName"
    FROM information_schema.columns
    WHERE table_schema = current_schema()
  `);
  const actual = new Map<string, Set<string>>();
  for (const row of rows) {
    const columns = actual.get(row.tableName) ?? new Set<string>();
    columns.add(row.columnName);
    actual.set(row.tableName, columns);
  }

  const missingTables: Array<{ model: string; table: string }> = [];
  const missingColumns: Array<{ model: string; table: string; columns: string[] }> = [];
  for (const item of contract) {
    const columns = actual.get(item.table);
    if (!columns) {
      missingTables.push({ model: item.model, table: item.table });
      continue;
    }
    const missing = item.columns.filter((column) => !columns.has(column));
    if (missing.length) missingColumns.push({ model: item.model, table: item.table, columns: missing });
  }

  const enumRows = await prisma.$queryRaw<EnumValueRow[]>(Prisma.sql`
    SELECT t.typname AS "enumName", e.enumlabel AS "enumValue"
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = current_schema()
  `);
  const actualEnums = new Map<string, Set<string>>();
  for (const row of enumRows) {
    const values = actualEnums.get(row.enumName) ?? new Set<string>();
    values.add(row.enumValue);
    actualEnums.set(row.enumName, values);
  }
  const missingEnumValues = Object.entries(REQUIRED_ENUM_VALUES).flatMap(([enumName, expected]) => {
    const actualValues = actualEnums.get(enumName) ?? new Set<string>();
    const missing = expected.filter((value) => !actualValues.has(value));
    return missing.length ? [{ enumName, values: missing }] : [];
  });

  const hasArchitectureColumns =
    actual.has("workspaces")
    && actual.has("workspace_members")
    && actual.get("products")?.has("ownerWorkspaceId")
    && actual.get("needs")?.has("ownerWorkspaceId")
    && actual.get("campaigns")?.has("ownerWorkspaceId")
    && actual.get("creators")?.has("workspaceId")
    && actual.get("payments")?.has("billingWorkspaceId")
    && actual.get("campaigns")?.has("platformFeeBps");

  const [architectureStats] = hasArchitectureColumns
    ? await prisma.$queryRaw<ArchitectureStats[]>(Prisma.sql`
        SELECT
          (SELECT count(*) FROM "users" u
            WHERE NOT EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || u."id"))::bigint AS "usersWithoutPersonalWorkspace",
          (SELECT count(*) FROM "users" u
            WHERE EXISTS (SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || u."id")
              AND NOT EXISTS (SELECT 1 FROM "workspace_members" wm WHERE wm."workspaceId" = 'ws_personal_' || u."id" AND wm."userId" = u."id" AND wm."role"::text = 'owner' AND wm."status" = 'active'))::bigint AS "usersWithoutOwnerMembership",
          (SELECT count(*) FROM "products" WHERE "creatorId" IS NOT NULL AND "ownerWorkspaceId" IS NULL)::bigint AS "productsWithoutWorkspace",
          (SELECT count(*) FROM "needs" WHERE "authorUserId" IS NOT NULL AND "ownerWorkspaceId" IS NULL)::bigint AS "needsWithoutWorkspace",
          (SELECT count(*) FROM "campaigns" WHERE "creatorId" IS NOT NULL AND "ownerWorkspaceId" IS NULL)::bigint AS "campaignsWithoutWorkspace",
          (SELECT count(*) FROM "creators" WHERE "userId" IS NOT NULL AND "workspaceId" IS NULL)::bigint AS "creatorsWithoutWorkspace",
          (SELECT count(*) FROM "payments" WHERE "userId" IS NOT NULL AND "billingWorkspaceId" IS NULL)::bigint AS "paymentsWithoutBillingWorkspace",
          (SELECT count(*) FROM "campaigns" WHERE COALESCE("feePercent", 0) > 0 AND COALESCE("platformFeeBps", 0) = 0)::bigint AS "campaignsWithLegacyFeeOnly"
      `)
    : [{
        usersWithoutPersonalWorkspace: ZERO_BIGINT,
        usersWithoutOwnerMembership: ZERO_BIGINT,
        productsWithoutWorkspace: ZERO_BIGINT,
        needsWithoutWorkspace: ZERO_BIGINT,
        campaignsWithoutWorkspace: ZERO_BIGINT,
        creatorsWithoutWorkspace: ZERO_BIGINT,
        paymentsWithoutBillingWorkspace: ZERO_BIGINT,
        campaignsWithLegacyFeeOnly: ZERO_BIGINT,
      }];

  const migrationTableExists = actual.has("_prisma_migrations");
  const failedMigrations = migrationTableExists
    ? await prisma.$queryRaw<MigrationIssue[]>(Prisma.sql`
        SELECT
          migration_name AS "migrationName",
          started_at AS "startedAt",
          finished_at AS "finishedAt",
          rolled_back_at AS "rolledBackAt",
          logs
        FROM "_prisma_migrations"
        WHERE finished_at IS NULL AND rolled_back_at IS NULL
        ORDER BY started_at ASC
      `)
    : [];

  const needColumns = actual.get("needs");
  const needStatsColumns = [
    "id", "slug", "title", "wantsCount", "testersCount", "willingToPayCount",
    "followerCount", "commentCount", "collectedAmount",
  ];
  const canInspectNeedData = Boolean(needColumns && needStatsColumns.every((column) => needColumns.has(column)));
  const [needStats] = canInspectNeedData
    ? await prisma.$queryRaw<Array<{ total: bigint; invalidCounters: bigint; blankIdentity: bigint }>>(Prisma.sql`
        SELECT
          count(*)::bigint AS "total",
          count(*) FILTER (WHERE
            COALESCE("wantsCount", 0) < 0 OR
            COALESCE("testersCount", 0) < 0 OR
            COALESCE("willingToPayCount", 0) < 0 OR
            COALESCE("followerCount", 0) < 0 OR
            COALESCE("commentCount", 0) < 0 OR
            COALESCE("collectedAmount", 0) < 0
          )::bigint AS "invalidCounters",
          count(*) FILTER (WHERE NULLIF("id", '') IS NULL OR NULLIF("slug", '') IS NULL OR NULLIF("title", '') IS NULL)::bigint AS "blankIdentity"
        FROM "needs"
      `)
    : [{ total: ZERO_BIGINT, invalidCounters: ZERO_BIGINT, blankIdentity: ZERO_BIGINT }];

  const report = {
    ok:
      migrationTableExists
      && missingTables.length === 0
      && missingColumns.length === 0
      && failedMigrations.length === 0
      && missingEnumValues.length === 0
      && Number(architectureStats?.usersWithoutPersonalWorkspace ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.usersWithoutOwnerMembership ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.productsWithoutWorkspace ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.needsWithoutWorkspace ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.campaignsWithoutWorkspace ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.creatorsWithoutWorkspace ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.paymentsWithoutBillingWorkspace ?? ZERO_BIGINT) === 0
      && Number(architectureStats?.campaignsWithLegacyFeeOnly ?? ZERO_BIGINT) === 0
      && Number(needStats?.invalidCounters ?? ZERO_BIGINT) === 0
      && Number(needStats?.blankIdentity ?? ZERO_BIGINT) === 0,
    checkedModels: contract.length,
    migrationTableExists,
    missingTables,
    missingColumns,
    missingEnumValues,
    architecture: {
      contractAvailable: Boolean(hasArchitectureColumns),
      usersWithoutPersonalWorkspace: Number(architectureStats?.usersWithoutPersonalWorkspace ?? ZERO_BIGINT),
      usersWithoutOwnerMembership: Number(architectureStats?.usersWithoutOwnerMembership ?? ZERO_BIGINT),
      productsWithoutWorkspace: Number(architectureStats?.productsWithoutWorkspace ?? ZERO_BIGINT),
      needsWithoutWorkspace: Number(architectureStats?.needsWithoutWorkspace ?? ZERO_BIGINT),
      campaignsWithoutWorkspace: Number(architectureStats?.campaignsWithoutWorkspace ?? ZERO_BIGINT),
      creatorsWithoutWorkspace: Number(architectureStats?.creatorsWithoutWorkspace ?? ZERO_BIGINT),
      paymentsWithoutBillingWorkspace: Number(architectureStats?.paymentsWithoutBillingWorkspace ?? ZERO_BIGINT),
      campaignsWithLegacyFeeOnly: Number(architectureStats?.campaignsWithLegacyFeeOnly ?? ZERO_BIGINT),
    },
    failedMigrations: failedMigrations.map((migration) => ({
      migrationName: migration.migrationName,
      startedAt: migration.startedAt,
      logs: migration.logs?.slice(0, 1_000) ?? null,
    })),
    needs: {
      total: Number(needStats?.total ?? ZERO_BIGINT),
      invalidCounters: Number(needStats?.invalidCounters ?? ZERO_BIGINT),
      blankIdentity: Number(needStats?.blankIdentity ?? ZERO_BIGINT),
    },
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("Database doctor failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
