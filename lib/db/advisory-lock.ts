import { Prisma } from "@prisma/client";

/**
 * Acquire a transaction-scoped PostgreSQL advisory lock without returning the
 * function's `void` column to Prisma. Prisma 6 cannot deserialize PostgreSQL
 * `void`, so the volatile lock call stays inside a materialized CTE while the
 * outer query exposes only a supported integer column.
 */
export async function acquireTransactionAdvisoryLock(
  tx: Prisma.TransactionClient,
  key: string,
) {
  const lockKey = key.trim();
  if (!lockKey) throw new Error("Advisory lock key is required.");

  const rows = await tx.$queryRaw<Array<{ locked: number }>>(Prisma.sql`
    WITH "rawag_lock_call" AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtext(${lockKey})) AS "ignored"
    )
    SELECT 1::int AS "locked"
    FROM "rawag_lock_call"
  `);

  if (rows[0]?.locked !== 1) {
    throw new Error("Failed to acquire transaction advisory lock.");
  }
}
