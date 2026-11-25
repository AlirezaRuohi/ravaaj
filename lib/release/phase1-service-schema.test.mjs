import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { checkServiceConsultationSchema } from "../../scripts/check-service-consultation-schema.mjs";

const intact = { requests: true, slots: true, history: true, noOverlap: true, rls: true };
const ready = { applied: true };

function fixture(...results) {
  const calls = [];
  return {
    calls,
    async $queryRaw(parts, ...args) {
      calls.push({ sql: parts.join("?"), args });
      assert.match(parts[0].trim(), /^SELECT\b/);
      return [results.shift()];
    },
  };
}

test("checks the consultation migration and exclusion constraint with read-only SQL", async () => {
  const prisma = fixture(intact, ready);
  assert.deepEqual(await checkServiceConsultationSchema(prisma), { ready: true });
  assert.match(prisma.calls[0].sql, /service_slots_no_overlap/);
  assert.match(prisma.calls[0].sql, /relrowsecurity AND NOT relforcerowsecurity/);
  assert.deepEqual(prisma.calls[1].args, [
    "20261122100000_service_consultation_requests",
    "20261122110000_lock_service_consultation_data_api",
  ]);
  assert.match(prisma.calls[1].sql, /finished_at IS NOT NULL[\s\S]*rolled_back_at IS NULL/);
});

test("incomplete schema or migration history fails closed", async () => {
  for (const missing of Object.keys(intact)) {
    const prisma = fixture({ ...intact, [missing]: false });
    assert.deepEqual(await checkServiceConsultationSchema(prisma), { ready: false, reason: "schema-incomplete" });
    assert.equal(prisma.calls.length, 1);
  }
  assert.deepEqual(await checkServiceConsultationSchema(fixture(intact, { applied: false })), {
    ready: false, reason: "migration-not-applied",
  });
});

test("database errors propagate so the caller cannot treat them as readiness", async () => {
  await assert.rejects(checkServiceConsultationSchema({
    async $queryRaw() {
      throw new Error("unavailable");
    },
  }), /unavailable/);
});

test("release ordering checks the schema after approval-gated migration on existing paths", () => {
  const vercel = readFileSync("scripts/vercel-build.mjs", "utf8");
  assert.match(vercel, /if \(isProductionDeployment\) \{[\s\S]+\["migrate", "deploy"\]\);\s+run\(process\.execPath, \["scripts\/check-service-consultation-schema\.mjs"\]/);
  const workflow = readFileSync(".github/workflows/release-database.yml", "utf8");
  assert.match(workflow, /environment: production-database[\s\S]+run: yarn db:release[\s\S]+run: node scripts\/check-service-consultation-schema\.mjs/);
  if (existsSync("railway.json")) {
    const config = JSON.parse(readFileSync("railway.json", "utf8"));
    assert.deepEqual(config.deploy.preDeployCommand, ["node scripts/check-service-consultation-schema.mjs"]);
    assert.equal(config.deploy.healthcheckPath, "/api/health");
  }
});

test("the additive migration locks the two service tables without restricting the server role", () => {
  const sql = readFileSync("prisma/migrations/20261122110000_lock_service_consultation_data_api/migration.sql", "utf8");
  const enabled = [...sql.matchAll(/ALTER TABLE "public"\."([^"]+)" ENABLE ROW LEVEL SECURITY/g)];
  assert.deepEqual(enabled.map(match => match[1]), ["service_requests", "service_consultation_slots"]);
  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE[\s\S]+FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE[\s\S]+TO service_role/);
  assert.doesNotMatch(sql, /FORCE ROW LEVEL SECURITY|DROP|TRUNCATE/);
});
