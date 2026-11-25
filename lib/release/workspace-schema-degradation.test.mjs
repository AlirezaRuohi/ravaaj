import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

const context = read("../workspaces/context.ts");
const verification = read("../../app/api/me/creator-verification/route.ts");
const settlement = read("../../app/api/me/settlement-account/route.ts");
const needs = read("../../app/api/needs/route.ts") + read("../data/need-list.ts");
const migration = read("../../prisma/migrations/20260816220000_workspace_revenue_architecture/migration.sql");

const revenueRoutes = {
  overview: read("../../app/api/me/revenue/overview/route.ts"),
  promotions: read("../../app/api/me/revenue/promotions/route.ts"),
  subscriptions: read("../../app/api/me/revenue/subscriptions/route.ts"),
  checkout: read("../../app/api/me/revenue/checkout/route.ts"),
  entitlements: read("../../app/api/me/revenue/entitlements/route.ts"),
  insights: read("../../app/api/me/revenue/insights/route.ts"),
  insightDetail: read("../../app/api/me/revenue/insights/[slug]/route.ts"),
};

test("the workspace context owns one drift vocabulary instead of per-route guards", () => {
  assert.match(context, /export const WORKSPACE_SCHEMA_PENDING_CODE = "WORKSPACE_SCHEMA_PENDING"/);
  assert.match(context, /export const WORKSPACE_SCHEMA_PENDING_MESSAGE = "[^"]*پشتیبانی[^"]*"/);
  assert.match(context, /export async function tryGetActiveWorkspaceForUser/);
  assert.match(context, /export async function withWorkspaceSchemaFallback<T, F = T>/);
  assert.match(context, /export function workspaceSchemaPendingResponse/);
  assert.match(context, /import \{ isDatabaseSchemaDriftError \} from "@\/lib\/db\/schema-compat"/);
});

test("only schema drift is swallowed; every other failure still surfaces", () => {
  const guards = context.match(/if \(!isDatabaseSchemaDriftError\(error\)\) throw error;/g) ?? [];
  assert.equal(guards.length, 2, "both tryGetActiveWorkspaceForUser and withWorkspaceSchemaFallback must rethrow non-drift errors");
  assert.match(context, /console\.warn\(`\[\$\{scope\}\] workspace schema unavailable/);
});

test("revenue endpoints answer 503 with a Persian notice rather than a 500", () => {
  assert.match(context, /\{ ok: false, code: WORKSPACE_SCHEMA_PENDING_CODE, message: WORKSPACE_SCHEMA_PENDING_MESSAGE \}/);
  assert.match(context, /status: 503/);
  assert.match(context, /"Cache-Control": "private, no-store, max-age=0, must-revalidate"/);
});

test("every workspace-only revenue handler is wrapped in the shared fallback", () => {
  for (const [name, source] of Object.entries(revenueRoutes)) {
    assert.match(source, /withWorkspaceSchemaFallback\(/, `${name} must wrap its handler body`);
    assert.match(source, /workspaceSchemaPendingResponse/, `${name} must answer with the pending response`);
    assert.doesNotMatch(
      source,
      /export async function (GET|POST|PATCH)\([^)]*\) \{(?:(?!withWorkspaceSchemaFallback)[\s\S])*?\n  const membership = await getActiveWorkspaceForUser/,
      `${name} must resolve the workspace inside the fallback, not before it`,
    );
  }
});

test("creator verification keeps a real pre-workspace read and write path", () => {
  assert.match(verification, /withWorkspaceSchemaFallback\("me:creator-verification"/);
  assert.match(verification, /async function legacyVerificationSnapshot/);
  assert.match(verification, /async function submitLegacyVerification/);
  assert.match(verification, /async function submitWorkspaceVerification/);
  // The degraded read reports the state actually stored on `creators.userId`
  // instead of resetting the settings card to "not_started".
  assert.match(verification, /prisma\.creator\.findUnique\(\{\s*where: \{ userId \}/);
  assert.match(verification, /prisma\.creator\.upsert\(\{\s*where: \{ userId \}/);
  assert.match(verification, /degraded: true,\s*\n\s*code: WORKSPACE_SCHEMA_PENDING_CODE/);
  // Guard replies must stay identical across both ownership models.
  assert.match(verification, /function verificationGuardResponse\(state: VerificationState, missing: string\[\]\)/);
  const guardCalls = verification.match(/verificationGuardResponse\(/g) ?? [];
  assert.equal(guardCalls.length, 3, "both submit paths must run the shared guard");
});

test("creator verification still satisfies the workspace-era contract", () => {
  assert.match(verification, /tx\.creator\.upsert/);
  assert.match(verification, /verification: "pending"/);
  assert.doesNotMatch(verification, /user\.update[\s\S]*?role:/);
  assert.doesNotMatch(verification, /select:\s*\{[^}]*role:\s*true/);
});

test("settlement account falls back to the creator metadata the migration adopts", () => {
  assert.match(settlement, /withWorkspaceSchemaFallback\(\s*"me:settlement-account"/);
  assert.match(settlement, /async function readLegacySettlement/);
  assert.match(settlement, /async function writeLegacySettlement/);
  assert.match(settlement, /creatorSettlementAccount/);
  for (const key of ["settlementIban", "settlementIbanStatus", "settlementAccountHolderName", "settlementIbanSubmittedAt"]) {
    assert.match(settlement, new RegExp(key), `the legacy path must keep writing ${key}`);
  }
  assert.match(settlement, /degraded: true/);
});

test("both settlement paths share the campaign locking and suspension rules", () => {
  assert.match(settlement, /async function lockCampaignsAffectedBySettlement/);
  assert.match(settlement, /pg_advisory_xact_lock\(hashtext\(/);
  assert.match(settlement, /async function suspendCampaignPayments/);
  assert.match(settlement, /paymentBlockedBySettlement: true/);
  const lockCalls = settlement.match(/lockCampaignsAffectedBySettlement\(tx,/g) ?? [];
  const suspendCalls = settlement.match(/suspendCampaignPayments\(tx, activeCampaigns, now\)/g) ?? [];
  assert.equal(lockCalls.length, 2, "the workspace and legacy transactions must both lock affected campaigns");
  assert.equal(suspendCalls.length, 2, "the workspace and legacy transactions must both suspend unverified payouts");
  assert.match(settlement, /isolationLevel: Prisma\.TransactionIsolationLevel\.ReadCommitted/);
});

test("settlement input is validated before any workspace lookup", () => {
  const validationAt = settlement.indexOf("شماره شبای معتبر");
  const fallbackAt = settlement.indexOf("withWorkspaceSchemaFallback(", settlement.indexOf("export async function POST"));
  assert.ok(validationAt > 0 && fallbackAt > 0);
  assert.ok(validationAt < fallbackAt, "a malformed IBAN must be rejected identically on both schema states");
});

test("the public needs list survives without the workspace tables", () => {
  assert.match(needs, /tryGetActiveWorkspaceForUser/);
  assert.match(needs, /const activeMembership = user && includeMine \? await tryGetActiveWorkspaceForUser\(user\.id\) : null;/);
});

test("the account dashboard counters fall back to legacy ownership", () => {
  const overview = read("../../app/api/me/overview/route.ts");
  assert.match(overview, /await tryGetActiveWorkspaceForUser\(userId\)/);
  assert.match(overview, /workspaceId: membership\?\.workspace\.id \?\? null/);
  assert.match(overview, /includeLegacyUserOwned: !membership \|\| membership\.workspace\.type === WorkspaceType\.personal/);
  assert.doesNotMatch(overview, /import \{ getActiveWorkspaceForUser \}/);
});

test("the purchased-insight page redirects instead of crashing on drift", () => {
  const page = read("../../app/(dashboard)/me/revenue/insights/[slug]/page.tsx");
  assert.match(page, /await tryGetActiveWorkspaceForUser\(userId\)/);
  assert.match(page, /if \(!membership \|\| membership\.workspace\.type !== WorkspaceType\.organization\) redirect\("\/me\/revenue\?view=insights"\)/);
});

test("the pending migration adopts everything the degraded paths write", () => {
  assert.match(migration, /UPDATE "creators" SET "workspaceId" = 'ws_personal_' \|\| "userId" WHERE "workspaceId" IS NULL/);
  assert.match(migration, /INSERT INTO "payout_accounts"/);
  assert.match(migration, /c\."metadata"->>'settlementIban'/);
  assert.match(migration, /c\."metadata"->>'settlementIbanStatus'/);
  assert.match(migration, /c\."metadata"->>'settlementAccountHolderName'/);
  assert.match(migration, /ON CONFLICT \("workspaceId", "iban"\) DO NOTHING;/);
});
