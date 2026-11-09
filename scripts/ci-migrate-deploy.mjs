import { mkdtemp, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const migrationsPath = path.join(root, "prisma", "migrations");
const targetMigration = "20261023170000_rename_ferjad_creator_slug";
const userId = "cmvdgze2n0009jg072oozb5tc";
const workspaceId = "ci_fixture_ferjad_slug_rename";
const previousSlug = "personal-cmvdgze2n0009jg072oozb5tc";
const prismaExecutable = path.join(
  root,
  "node_modules",
  ".bin",
  `prisma${process.platform === "win32" ? ".cmd" : ""}`,
);

function runPrisma(args) {
  const result = spawnSync(prismaExecutable, args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Prisma ${args.join(" ")} failed with exit code ${result.status ?? "unknown"}`);
  }
}

async function prepareSupabaseApiRoleFixture() {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  try {
    await db.$executeRawUnsafe(`
      DO $roles$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          EXECUTE 'CREATE ROLE anon NOLOGIN';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          EXECUTE 'CREATE ROLE authenticated NOLOGIN';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
          EXECUTE 'CREATE ROLE service_role NOLOGIN BYPASSRLS';
        END IF;

        EXECUTE 'GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role';
        EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role';
        EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role';
        EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role';
      END
      $roles$;
    `);
  } finally {
    await db.$disconnect();
  }
}

const tsxExecutable = path.join(
  root,
  "node_modules",
  ".bin",
  `tsx${process.platform === "win32" ? ".cmd" : ""}`,
);

function runTsx(args) {
  const result = spawnSync(tsxExecutable, args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`tsx ${args.join(" ")} failed with exit code ${result.status ?? "unknown"}`);
  }
}

async function createMigrationFixture() {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        'INSERT INTO "users" ("id", "createdAt", "updatedAt") VALUES ($1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        userId,
      );
      await tx.$executeRawUnsafe(
        'INSERT INTO "workspaces" ("id", "type", "displayName", "slug", "status", "createdByUserId", "createdAt", "updatedAt") VALUES ($1, \'personal\'::"WorkspaceType", $2, $3, \'active\'::"WorkspaceStatus", $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        workspaceId,
        "CI migration fixture",
        previousSlug,
        userId,
      );
      await tx.$executeRawUnsafe(
        'INSERT INTO "workspace_members" ("id", "workspaceId", "userId", "role", "status", "joinedAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, \'owner\'::"WorkspaceMemberRole", \'active\', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
        `wsm_${workspaceId}`,
        workspaceId,
        userId,
      );
    });
  } finally {
    await db.$disconnect();
  }
}

async function removeMigrationFixture() {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('DELETE FROM "workspace_slug_aliases" WHERE "workspaceId" = $1', workspaceId);
      await tx.$executeRawUnsafe('DELETE FROM "workspace_members" WHERE "workspaceId" = $1', workspaceId);
      await tx.$executeRawUnsafe('DELETE FROM "workspaces" WHERE "id" = $1', workspaceId);
      await tx.$executeRawUnsafe('DELETE FROM "users" WHERE "id" = $1', userId);
    });
  } finally {
    await db.$disconnect();
  }
}

async function main() {
  runPrisma(["generate"]);
  await prepareSupabaseApiRoleFixture();

  const entries = await readdir(migrationsPath, { withFileTypes: true });
  const migrationNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const targetIndex = migrationNames.indexOf(targetMigration);
  if (targetIndex < 0) throw new Error(`Required CI data migration was not found: ${targetMigration}`);

  const postponed = migrationNames.slice(targetIndex);
  const holdPath = await mkdtemp(path.join(root, ".ci-migrations-"));
  const moved = [];
  let fixtureCreated = false;

  try {
    for (const name of postponed) {
      await rename(path.join(migrationsPath, name), path.join(holdPath, name));
      moved.push(name);
    }

    runPrisma(["migrate", "deploy"]);
    await createMigrationFixture();
    fixtureCreated = true;
  } finally {
    for (const name of moved.reverse()) {
      await rename(path.join(holdPath, name), path.join(migrationsPath, name));
    }
    await rm(holdPath, { recursive: true, force: true });
  }

  try {
    runPrisma(["migrate", "deploy"]);
    runTsx(["scripts/verify-public-data-api-lockdown.ts"]);
  } finally {
    if (fixtureCreated) await removeMigrationFixture();
  }

  console.log("CI database migrations completed; the account-specific migration was verified with a temporary fixture.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
