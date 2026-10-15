import { PrismaClient } from "@prisma/client";
import { fileURLToPath } from "node:url";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";

export const REQUIRED_V2_TABLES = Object.freeze([
  "admin_audit_logs", "admin_records", "payments", "plus_v2_prices",
  "plus_v2_addon_prices", "plus_v2_addon_orders", "plus_v2_addon_usages",
  "plus_v2_subscriptions", "plus_v2_subscription_audit",
  "plus_v2_growth_requests", "plus_v2_growth_consents",
  "plus_v2_growth_deliveries", "plus_v2_offer_redemptions",
]);
export const REQUIRED_PLAN_TERMS = Object.freeze(
  ["discover", "growth", "peak"].flatMap(plan => [1, 3, 6, 12].map(months => `${plan}:${months}`)),
);

export function validateStagingTarget(env) {
  if (env.VERCEL_ENV === "production")
    return { passed: false, reason: "Production runtime is never an acceptable staging audit target." };
  let url;
  try { url = new URL(env.DATABASE_URL || ""); }
  catch { return { passed: false, reason: "Staging DATABASE_URL is missing or invalid." }; }
  const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const allowed = /^(?:rawag[a-z0-9_]*_(?:test|staging)|rawag_v2_test)$/i.test(name);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !allowed)
    return { passed: false, reason: "Database name is not an explicitly isolated Rawag staging/test database." };
  if (!url.hostname || /(?:^|[.-])prod(?:uction)?(?:[.-]|$)/i.test(url.hostname))
    return { passed: false, reason: "Staging hostname cannot be a production endpoint." };
  return { passed: true, database: name };
}

export function assessStagingReadiness(snapshot) {
  const blockers = [];
  const found = new Set(snapshot.tables || []);
  for (const name of REQUIRED_V2_TABLES) {
    if (!found.has(name)) blockers.push(`missing required table: ${name}`);
  }
  if (!found.has("_prisma_migrations")) blockers.push("missing Prisma migration ledger: _prisma_migrations");
  if (found.has("_prisma_migrations") && (snapshot.migrationCount ?? 0) < 1)
    blockers.push("Prisma migration ledger has no completed migrations");
  const appliedMigrations = new Set(snapshot.appliedMigrationNames || []);
  for (const migration of snapshot.expectedMigrationNames || []) {
    if (!appliedMigrations.has(migration)) blockers.push(`not applied in staging: ${migration}`);
  }
  if ((snapshot.pendingMigrations ?? 0) > 0)
    blockers.push(`${snapshot.pendingMigrations} incomplete Prisma migration(s)`);
  const prices = new Set(snapshot.approvedPlanTerms || []);
  for (const pair of REQUIRED_PLAN_TERMS) if (!prices.has(pair))
    blockers.push(`no approved active IRT plan price: ${pair}`);
  const addonCodes = new Set(snapshot.approvedAddonCodes || []);
  for (const code of snapshot.expectedAddonCodes || []) {
    if (!addonCodes.has(code)) blockers.push(`no approved active IRT add-on offer: ${code}`);
  }
  if ((snapshot.invalidPlanPrices ?? 0) > 0 || (snapshot.invalidAddonPrices ?? 0) > 0)
    blockers.push("invalid active approved price or currency in staging");
  if ((snapshot.paidWithoutVerifiedPayment ?? 0) > 0)
    blockers.push("paid add-on order exists without verified live gateway payment");
  return { ready: blockers.length === 0, blockers,
    counts: { tables: found.size, migrations: snapshot.migrationCount ?? 0,
      approvedPlanTerms: prices.size, approvedAddonCodes: addonCodes.size } };
}

const integer = value => Number(value ?? 0);
export async function collectStagingSnapshot(db, expectedAddonCodes) {
  const tables = (await db.$queryRawUnsafe(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
  )).map(x => x.table_name);
  const found = new Set(tables);
  const snapshot = { tables, expectedAddonCodes, expectedMigrationNames: [], appliedMigrationNames: [], migrationCount: 0, pendingMigrations: 0,
    approvedPlanTerms: [], approvedAddonCodes: [], invalidPlanPrices: 0,
    invalidAddonPrices: 0, paidWithoutVerifiedPayment: 0 };

  if (found.has("_prisma_migrations")) {
    const [row] = await db.$queryRawUnsafe(
      'SELECT COUNT(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::int AS completed, COUNT(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::int AS pending FROM public._prisma_migrations'
    );
    snapshot.migrationCount = integer(row?.completed);
    snapshot.pendingMigrations = integer(row?.pending);
    snapshot.appliedMigrationNames = (await db.$queryRawUnsafe(
      "SELECT migration_name FROM public._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL"
    )).map(row => row.migration_name);
  }
  if (found.has("plus_v2_prices")) {
    snapshot.approvedPlanTerms = (await db.$queryRawUnsafe(
      'SELECT "planKey", "termMonths" FROM public.plus_v2_prices WHERE active = true AND "approvedAt" IS NOT NULL AND amount > 0 AND currency = \'IRT\''
    )).map(row => `${row.planKey}:${row.termMonths}`);
    const [row] = await db.$queryRawUnsafe(
      'SELECT COUNT(*)::int AS count FROM public.plus_v2_prices WHERE active = true AND ("approvedAt" IS NULL OR amount <= 0 OR currency <> \'IRT\' OR "priceVersion" < 1)'
    );
    snapshot.invalidPlanPrices = integer(row?.count);
  }
  if (found.has("plus_v2_addon_prices")) {
    snapshot.approvedAddonCodes = (await db.$queryRawUnsafe(
      'SELECT DISTINCT code FROM public.plus_v2_addon_prices WHERE active = true AND "approvedAt" IS NOT NULL AND amount > 0 AND currency = \'IRT\''
    )).map(row => row.code);
    const [row] = await db.$queryRawUnsafe(
      'SELECT COUNT(*)::int AS count FROM public.plus_v2_addon_prices WHERE active = true AND ("approvedAt" IS NULL OR amount <= 0 OR currency <> \'IRT\' OR "priceVersion" < 1)'
    );
    snapshot.invalidAddonPrices = integer(row?.count);
  }
  if (found.has("plus_v2_addon_orders") && found.has("payments")) {
    const [row] = await db.$queryRawUnsafe(
      'SELECT COUNT(*)::int AS count FROM public.plus_v2_addon_orders o LEFT JOIN public.payments p ON p.id = o."paymentId" WHERE o.status = \'active\' AND (p.id IS NULL OR p.status <> \'success\' OR p."verifiedAt" IS NULL OR p."refundedAt" IS NOT NULL OR p.mock = true)'
    );
    snapshot.paidWithoutVerifiedPayment = integer(row?.count);
  }
  return snapshot;
}

async function main() {
  const target = validateStagingTarget(process.env);
  if (!target.passed) {
    process.stderr.write(`Rawag V2 staging audit BLOCKED: ${target.reason}\n`);
    process.exitCode = 1;
    return;
  }
  const { PLUS_ADDONS } = await import("../lib/revenue/plus-v2-addons.ts");
  const expectedMigrationNames = readdirSync(new URL("../prisma/migrations/", import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^\d{14}_/.test(entry.name)).map(entry => entry.name);
  const db = new PrismaClient();
  try {
    const [actual] = await db.$queryRawUnsafe("SELECT current_database() AS name");
    if (actual?.name !== target.database) throw Error("Connected database identity differs from staging URL");
    const snapshot = await collectStagingSnapshot(db, PLUS_ADDONS.map(x => x.id));
    snapshot.expectedMigrationNames = expectedMigrationNames;
    const result = assessStagingReadiness(snapshot);
    process.stdout.write(JSON.stringify({ database: target.database, readiness: result,
      securityNote: "Read-only inspection; neither backup/restore nor provider E2E was executed." }, null, 2) + "\n");
    if (!result.ready) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`Rawag V2 staging audit failed: ${error instanceof Error ? error.name : "UnknownError"}\n`);
    process.exitCode = 1;
  } finally { await db.$disconnect(); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
