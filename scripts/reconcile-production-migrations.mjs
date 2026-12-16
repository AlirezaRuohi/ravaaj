import { spawnSync } from "node:child_process";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const TARGET_MIGRATIONS = [
  "20260822120000_link_admin_users_to_users",
  "20260822200000_admin_first_login_password",
  "20260823000000_admin_session_history",
];

const root = process.cwd();
const prismaExecutable = path.join(
  root,
  "node_modules",
  ".bin",
  `prisma${process.platform === "win32" ? ".cmd" : ""}`,
);

function fail(message) {
  throw new Error(`[production-migration-reconcile] ${message}`);
}

function createClient() {
  return new PrismaClient({
    log: ["error"],
  });
}

async function migrationRows(prisma) {
  return prisma.$queryRawUnsafe(`
    SELECT
      migration_name AS "migrationName",
      finished_at AS "finishedAt",
      rolled_back_at AS "rolledBackAt",
      started_at AS "startedAt"
    FROM "_prisma_migrations"
    WHERE migration_name IN (
      '20260822120000_link_admin_users_to_users',
      '20260822200000_admin_first_login_password',
      '20260823000000_admin_session_history'
    )
    ORDER BY started_at DESC
  `);
}

function appliedMigrationNames(rows) {
  return new Set(
    rows
      .filter((row) => row.finishedAt && !row.rolledBackAt)
      .map((row) => String(row.migrationName)),
  );
}

async function assertNoForeignFailedMigration(prisma) {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT migration_name AS "migrationName"
    FROM "_prisma_migrations"
    WHERE finished_at IS NULL
      AND rolled_back_at IS NULL
    ORDER BY started_at ASC
  `);
  const foreign = rows
    .map((row) => String(row.migrationName))
    .filter((name) => !TARGET_MIGRATIONS.includes(name));
  if (foreign.length) {
    fail(`refusing to reconcile unrelated failed migration(s): ${foreign.join(", ")}`);
  }
}

async function tableExists(prisma, table) {
  const [row] = await prisma.$queryRawUnsafe(
    `SELECT to_regclass($1)::text AS "name"`,
    `public.${table}`,
  );
  return Boolean(row?.name);
}

async function columnMap(prisma, table) {
  const rows = await prisma.$queryRawUnsafe(
    `
      SELECT
        column_name AS "columnName",
        data_type AS "dataType",
        is_nullable AS "isNullable",
        column_default AS "columnDefault"
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = $1
    `,
    table,
  );
  return new Map(rows.map((row) => [String(row.columnName), row]));
}

function assertColumn(columns, name, { dataType, nullable, defaultIncludes = null }) {
  const column = columns.get(name);
  if (!column) fail(`required column is missing: ${name}`);
  if (String(column.dataType) !== dataType) {
    fail(`${name} has unexpected type ${String(column.dataType)}; expected ${dataType}`);
  }
  if (String(column.isNullable) !== nullable) {
    fail(`${name} has unexpected nullability ${String(column.isNullable)}; expected ${nullable}`);
  }
  if (defaultIncludes && !String(column.columnDefault ?? "").toLowerCase().includes(defaultIncludes)) {
    fail(`${name} is missing the expected default ${defaultIncludes}`);
  }
}

async function assertNoDuplicateAdminLinks(prisma) {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT "userId", count(*)::int AS "count"
    FROM "admin_users"
    WHERE "userId" IS NOT NULL
    GROUP BY "userId"
    HAVING count(*) > 1
    LIMIT 1
  `);
  if (rows.length) fail("admin_users.userId contains duplicates; refusing automatic reconciliation");
}

async function assertNoOrphanAdminLinks(prisma) {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT au."userId"
    FROM "admin_users" au
    LEFT JOIN "users" u ON u."id" = au."userId"
    WHERE au."userId" IS NOT NULL
      AND u."id" IS NULL
    LIMIT 1
  `);
  if (rows.length) fail("admin_users.userId contains an orphan reference; refusing automatic reconciliation");
}

async function assertNoOrphanAdminSessions(prisma) {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT s."adminId"
    FROM "admin_sessions" s
    LEFT JOIN "admin_users" a ON a."id" = s."adminId"
    WHERE a."id" IS NULL
    LIMIT 1
  `);
  if (rows.length) fail("admin_sessions contains an orphan adminId; refusing automatic reconciliation");
}

async function ensureAdminContract(prisma) {
  if (!(await tableExists(prisma, "admin_users"))) fail("admin_users table is missing");
  if (!(await tableExists(prisma, "users"))) fail("users table is missing");

  await prisma.$executeRawUnsafe(`ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "userId" TEXT`);
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "admin_users" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false`,
  );

  const adminColumns = await columnMap(prisma, "admin_users");
  assertColumn(adminColumns, "userId", { dataType: "text", nullable: "YES" });
  assertColumn(adminColumns, "mustChangePassword", {
    dataType: "boolean",
    nullable: "NO",
    defaultIncludes: "false",
  });

  await assertNoDuplicateAdminLinks(prisma);
  await assertNoOrphanAdminLinks(prisma);

  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_userId_key" ON "admin_users"("userId")`,
  );
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'admin_users_userId_fkey'
          AND conrelid = 'public.admin_users'::regclass
      ) THEN
        ALTER TABLE "admin_users"
          ADD CONSTRAINT "admin_users_userId_fkey"
          FOREIGN KEY ("userId") REFERENCES "users"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "admin_sessions" (
      "id" TEXT NOT NULL,
      "adminId" TEXT NOT NULL,
      "ipAddress" TEXT,
      "userAgent" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "expiresAt" TIMESTAMP(3) NOT NULL,
      "revokedAt" TIMESTAMP(3),
      "revokedReason" TEXT,
      CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
    )
  `);

  const sessionColumns = await columnMap(prisma, "admin_sessions");
  for (const [name, expected] of Object.entries({
    id: { dataType: "text", nullable: "NO" },
    adminId: { dataType: "text", nullable: "NO" },
    ipAddress: { dataType: "text", nullable: "YES" },
    userAgent: { dataType: "text", nullable: "YES" },
    createdAt: { dataType: "timestamp without time zone", nullable: "NO" },
    lastSeenAt: { dataType: "timestamp without time zone", nullable: "NO" },
    expiresAt: { dataType: "timestamp without time zone", nullable: "NO" },
    revokedAt: { dataType: "timestamp without time zone", nullable: "YES" },
    revokedReason: { dataType: "text", nullable: "YES" },
  })) {
    assertColumn(sessionColumns, name, expected);
  }

  await assertNoOrphanAdminSessions(prisma);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "admin_sessions_adminId_createdAt_idx"
      ON "admin_sessions"("adminId", "createdAt")
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "admin_sessions_adminId_revokedAt_expiresAt_idx"
      ON "admin_sessions"("adminId", "revokedAt", "expiresAt")
  `);
  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'admin_sessions_adminId_fkey'
          AND conrelid = 'public.admin_sessions'::regclass
      ) THEN
        ALTER TABLE "admin_sessions"
          ADD CONSTRAINT "admin_sessions_adminId_fkey"
          FOREIGN KEY ("adminId") REFERENCES "admin_users"("id")
          ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$
  `);
}

async function verifyIndex(prisma, name, requiredParts) {
  const [row] = await prisma.$queryRawUnsafe(
    `SELECT indexdef AS "indexDef" FROM pg_indexes WHERE schemaname = current_schema() AND indexname = $1`,
    name,
  );
  const definition = String(row?.indexDef ?? "");
  if (!definition || !requiredParts.every((part) => definition.includes(part))) {
    fail(`index ${name} does not match the required contract`);
  }
}

async function verifyForeignKey(prisma, table, name, expectedDefinition, updateAction, deleteAction) {
  const [row] = await prisma.$queryRawUnsafe(
    `
      SELECT
        pg_get_constraintdef(c.oid) AS "definition",
        c.confupdtype::text AS "updateAction",
        c.confdeltype::text AS "deleteAction"
      FROM pg_constraint c
      WHERE c.conname = $1
        AND c.conrelid = $2::regclass
        AND c.contype = 'f'
    `,
    name,
    `public.${table}`,
  );
  if (!row) fail(`foreign key ${name} is missing`);
  const definition = String(row.definition ?? "");
  if (!expectedDefinition.every((part) => definition.includes(part))) {
    fail(`foreign key ${name} targets an unexpected table or column`);
  }
  if (String(row.updateAction) !== updateAction || String(row.deleteAction) !== deleteAction) {
    fail(`foreign key ${name} has unexpected update/delete actions`);
  }
}

async function verifyAdminContract(prisma) {
  const adminColumns = await columnMap(prisma, "admin_users");
  assertColumn(adminColumns, "userId", { dataType: "text", nullable: "YES" });
  assertColumn(adminColumns, "mustChangePassword", {
    dataType: "boolean",
    nullable: "NO",
    defaultIncludes: "false",
  });
  await verifyIndex(prisma, "admin_users_userId_key", ["UNIQUE INDEX", '"userId"']);
  await verifyForeignKey(
    prisma,
    "admin_users",
    "admin_users_userId_fkey",
    ['FOREIGN KEY ("userId")', 'REFERENCES users(id)'],
    "c",
    "n",
  );

  const sessionColumns = await columnMap(prisma, "admin_sessions");
  if (sessionColumns.size < 9) fail("admin_sessions does not expose the complete runtime column contract");
  await verifyIndex(prisma, "admin_sessions_adminId_createdAt_idx", ['"adminId"', '"createdAt"']);
  await verifyIndex(prisma, "admin_sessions_adminId_revokedAt_expiresAt_idx", [
    '"adminId"',
    '"revokedAt"',
    '"expiresAt"',
  ]);
  await verifyForeignKey(
    prisma,
    "admin_sessions",
    "admin_sessions_adminId_fkey",
    ['FOREIGN KEY ("adminId")', 'REFERENCES admin_users(id)'],
    "c",
    "c",
  );
}

async function isMigrationApplied(name) {
  const prisma = createClient();
  try {
    const rows = await migrationRows(prisma);
    return appliedMigrationNames(rows).has(name);
  } finally {
    await prisma.$disconnect();
  }
}

async function resolveApplied(name) {
  const result = spawnSync(prismaExecutable, ["migrate", "resolve", "--applied", name], {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status === 0) return;
  if (await isMigrationApplied(name)) {
    console.warn(`[production-migration-reconcile] ${name} was resolved concurrently; continuing.`);
    return;
  }
  fail(`prisma migrate resolve failed for ${name} with exit code ${result.status ?? "unknown"}`);
}

async function main() {
  if (process.env.VERCEL_ENV !== "production" && process.env.DATABASE_RELEASE_APPROVED !== "true") {
    console.log("Production migration reconciliation skipped outside Vercel Production.");
    return;
  }
  if (!process.env.DATABASE_URL?.trim() || !process.env.DIRECT_URL?.trim()) {
    fail("DATABASE_URL and DIRECT_URL are required");
  }

  let prisma = createClient();
  let unresolved = [];
  try {
    await assertNoForeignFailedMigration(prisma);
    const rows = await migrationRows(prisma);
    const applied = appliedMigrationNames(rows);
    unresolved = TARGET_MIGRATIONS.filter((name) => !applied.has(name));
    if (!unresolved.length) {
      console.log("Production admin migration history is already reconciled.");
      return;
    }

    console.log(
      `[production-migration-reconcile] validating known admin drift before resolving: ${unresolved.join(", ")}`,
    );
    await ensureAdminContract(prisma);
    await verifyAdminContract(prisma);
  } finally {
    await prisma.$disconnect();
  }

  for (const name of unresolved) {
    await resolveApplied(name);
  }

  prisma = createClient();
  try {
    await verifyAdminContract(prisma);
    const rows = await migrationRows(prisma);
    const applied = appliedMigrationNames(rows);
    const stillMissing = TARGET_MIGRATIONS.filter((name) => !applied.has(name));
    if (stillMissing.length) fail(`migration history is still incomplete: ${stillMissing.join(", ")}`);
    await assertNoForeignFailedMigration(prisma);
  } finally {
    await prisma.$disconnect();
  }

  console.log("Production admin migration history reconciled and verified.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
