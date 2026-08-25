import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

/**
 * Production migrations run only through the reviewed `Release database`
 * workflow — the Vercel build never touches the database. An application
 * deployment can therefore run ahead of `prisma migrate deploy`, which is
 * exactly when `admin_users.userId`, `admin_users.mustChangePassword` or the
 * `admin_sessions` table are still missing in production.
 *
 * Prisma always writes every column its schema knows about (including columns
 * left out of `data`, because static `@default` values are inlined into the
 * INSERT), so `prisma.adminUser.create()` cannot be made to work against the
 * older shape. These helpers read the shape the database actually has and
 * build the write from it.
 */
export type AdminSchemaCapabilities = {
  tableExists: boolean;
  linkedUserColumn: boolean;
  firstLoginColumn: boolean;
  mfaColumn: boolean;
  permissionsColumn: boolean;
  sessionTable: boolean;
};

export const MIGRATED_ADMIN_SCHEMA: AdminSchemaCapabilities = {
  tableExists: true,
  linkedUserColumn: true,
  firstLoginColumn: true,
  mfaColumn: true,
  permissionsColumn: true,
  sessionTable: true,
};

const CAPABILITY_TTL_MS = 30_000;

let cached: { value: AdminSchemaCapabilities; expiresAt: number } | null = null;
let pendingProbe: Promise<AdminSchemaCapabilities> | null = null;

function adminColumnExists(column: string) {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'admin_users'
      AND column_name = ${column}
  )`;
}

async function probeAdminSchema(): Promise<AdminSchemaCapabilities> {
  const [row] = await prisma.$queryRaw<AdminSchemaCapabilities[]>(Prisma.sql`
    SELECT
      to_regclass(current_schema() || '.admin_users') IS NOT NULL AS "tableExists",
      to_regclass(current_schema() || '.admin_sessions') IS NOT NULL AS "sessionTable",
      ${adminColumnExists("userId")} AS "linkedUserColumn",
      ${adminColumnExists("mustChangePassword")} AS "firstLoginColumn",
      ${adminColumnExists("mfaEnabled")} AS "mfaColumn",
      ${adminColumnExists("permissions")} AS "permissionsColumn"
  `);
  // A database without `admin_users` at all is a different failure; let the
  // normal Prisma error surface instead of silently degrading every write.
  if (!row || !row.tableExists) return MIGRATED_ADMIN_SCHEMA;
  return row;
}

export async function readAdminSchemaCapabilities(): Promise<AdminSchemaCapabilities> {
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (!pendingProbe) {
    pendingProbe = probeAdminSchema()
      .then((value) => {
        cached = { value, expiresAt: Date.now() + CAPABILITY_TTL_MS };
        return value;
      })
      .catch((error) => {
        // Never let a probe failure disable admin management: assume the
        // migrated shape and let the per-query fallbacks decide.
        console.warn("Admin schema probe failed", {
          message: error instanceof Error ? error.message : String(error),
        });
        return MIGRATED_ADMIN_SCHEMA;
      })
      .finally(() => {
        pendingProbe = null;
      });
  }
  return pendingProbe;
}

export function forgetAdminSchemaCapabilities() {
  cached = null;
}

/**
 * Unique-constraint detection that also covers the raw-SQL write path, where a
 * violation surfaces as `P2010` carrying the PostgreSQL code instead of the
 * `P2002` that Prisma's typed client reports.
 */
export function adminUniqueViolationField(error: unknown): "email" | "userId" | null {
  if (typeof error !== "object" || error === null) return null;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const meta = "meta" in error
    ? (error as { meta?: { code?: unknown; target?: unknown; message?: unknown } }).meta
    : undefined;
  const violated = code === "P2002" || (code === "P2010" && String(meta?.code ?? "") === "23505");
  if (!violated) return null;
  const target = Array.isArray(meta?.target) ? meta.target.join(",") : String(meta?.target ?? "");
  const details = `${target} ${String(meta?.message ?? "")} ${error instanceof Error ? error.message : ""}`;
  return /userId/.test(details) ? "userId" : "email";
}

export type NewAdminUserInput = {
  userId: string | null;
  email: string;
  name: string;
  role: string;
  status: string;
  mfaEnabled: boolean;
  mustChangePassword: boolean;
  permissions: string[];
  passwordHash: string;
};

/**
 * Inserts one `admin_users` row using only the columns the database has.
 * `createdAt`/`updatedAt` are written explicitly because `updatedAt` is
 * maintained by Prisma, not by a database default.
 */
export async function insertAdminUserForSchema(
  input: NewAdminUserInput,
  capabilities: AdminSchemaCapabilities,
): Promise<{ id: string }> {
  const id = crypto.randomUUID();
  const columns: Prisma.Sql[] = [
    Prisma.raw(`"id"`),
    Prisma.raw(`"email"`),
    Prisma.raw(`"passwordHash"`),
    Prisma.raw(`"name"`),
    Prisma.raw(`"role"`),
    Prisma.raw(`"status"`),
    Prisma.raw(`"createdAt"`),
    Prisma.raw(`"updatedAt"`),
  ];
  const values: Prisma.Sql[] = [
    Prisma.sql`${id}`,
    Prisma.sql`${input.email}`,
    Prisma.sql`${input.passwordHash}`,
    Prisma.sql`${input.name}`,
    Prisma.sql`${input.role}`,
    Prisma.sql`${input.status}`,
    Prisma.sql`NOW()`,
    Prisma.sql`NOW()`,
  ];
  const optional: Array<{ available: boolean; column: string; value: Prisma.Sql }> = [
    { available: capabilities.permissionsColumn, column: "permissions", value: Prisma.sql`${input.permissions}::text[]` },
    { available: capabilities.mfaColumn, column: "mfaEnabled", value: Prisma.sql`${input.mfaEnabled}` },
    { available: capabilities.linkedUserColumn, column: "userId", value: Prisma.sql`${input.userId}` },
    { available: capabilities.firstLoginColumn, column: "mustChangePassword", value: Prisma.sql`${input.mustChangePassword}` },
  ];
  for (const item of optional) {
    if (!item.available) continue;
    columns.push(Prisma.raw(`"${item.column}"`));
    values.push(item.value);
  }
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO "admin_users" (${Prisma.join(columns)}) VALUES (${Prisma.join(values)})
  `);
  return { id };
}
