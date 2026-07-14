import { prisma } from "@/lib/db/prisma";

let repairPromise: Promise<void> | null = null;

export function isAccountLinkSchemaError(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = (error as { code?: unknown }).code;
  if (code !== "P2022") return false;

  const message = error instanceof Error ? error.message : String(error);
  return ["emailVerifiedAt", "phoneVerifiedAt", "mergedIntoUserId"].some((column) =>
    message.includes(column),
  );
}

/**
 * Repairs only the columns required by verified identity linking.
 *
 * This is a guarded runtime fallback for deployments whose database missed the
 * matching Prisma migration. The checked-in idempotent migration remains the
 * primary path; this fallback prevents a valid OTP from becoming unusable while
 * the production database is one migration behind.
 */
export async function ensureAccountLinkSchema() {
  if (!repairPromise) {
    repairPromise = prisma
      .$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe(
            `SELECT pg_advisory_xact_lock(hashtext('rawag:account-link-schema:v1'))`,
          );
          await tx.$executeRawUnsafe(
            `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phoneVerifiedAt" TIMESTAMP(3)`,
          );
          await tx.$executeRawUnsafe(
            `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3)`,
          );
          await tx.$executeRawUnsafe(
            `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mergedIntoUserId" TEXT`,
          );
          await tx.$executeRawUnsafe(
            `CREATE INDEX IF NOT EXISTS "users_mergedIntoUserId_idx" ON "users"("mergedIntoUserId")`,
          );
          await tx.$executeRawUnsafe(`
            DO $$
            BEGIN
              IF NOT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conname = 'users_mergedIntoUserId_fkey'
              ) THEN
                ALTER TABLE "users"
                  ADD CONSTRAINT "users_mergedIntoUserId_fkey"
                  FOREIGN KEY ("mergedIntoUserId") REFERENCES "users"("id")
                  ON DELETE SET NULL ON UPDATE CASCADE;
              END IF;
            END
            $$
          `);
          await tx.$executeRawUnsafe(`
            UPDATE "users"
            SET "phoneVerifiedAt" = COALESCE("phoneVerifiedAt", "createdAt")
            WHERE "phone" IS NOT NULL
          `);
        },
        { maxWait: 10_000, timeout: 30_000 },
      )
      .then(() => undefined)
      .finally(() => {
        repairPromise = null;
      });
  }
  return repairPromise;
}
