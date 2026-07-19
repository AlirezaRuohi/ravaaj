import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db/prisma";

type ColumnRow = {
  tableName: string;
  columnName: string;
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
      && Number(needStats?.invalidCounters ?? ZERO_BIGINT) === 0
      && Number(needStats?.blankIdentity ?? ZERO_BIGINT) === 0,
    checkedModels: contract.length,
    migrationTableExists,
    missingTables,
    missingColumns,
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
