import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  getSmsIrConfig,
  SMS_IR_DEFAULT_CODE_PARAMETER,
  SMS_IR_DEFAULT_LINE_NUMBER,
  SMS_IR_DEFAULT_TEMPLATE_ID,
} from "@/lib/communications/sms-ir-config";

test("SMS.ir uses project defaults and only requires the API key secret", () => {
  const previous = {
    template: process.env.SMS_IR_TEMPLATE_ID,
    line: process.env.SMS_IR_LINE_NUMBER,
    parameter: process.env.SMS_IR_CODE_PARAMETER,
  };

  delete process.env.SMS_IR_TEMPLATE_ID;
  delete process.env.SMS_IR_LINE_NUMBER;
  delete process.env.SMS_IR_CODE_PARAMETER;

  try {
    const config = getSmsIrConfig();
    assert.equal(config.templateId, SMS_IR_DEFAULT_TEMPLATE_ID);
    assert.equal(config.lineNumber, SMS_IR_DEFAULT_LINE_NUMBER);
    assert.equal(config.codeParameter, SMS_IR_DEFAULT_CODE_PARAMETER);
  } finally {
    if (previous.template === undefined) delete process.env.SMS_IR_TEMPLATE_ID;
    else process.env.SMS_IR_TEMPLATE_ID = previous.template;
    if (previous.line === undefined) delete process.env.SMS_IR_LINE_NUMBER;
    else process.env.SMS_IR_LINE_NUMBER = previous.line;
    if (previous.parameter === undefined) delete process.env.SMS_IR_CODE_PARAMETER;
    else process.env.SMS_IR_CODE_PARAMETER = previous.parameter;
  }
});

test("Vercel builds stay read-only and Production database releases require explicit approval", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
    scripts?: Record<string, string>;
  };
  const buildScript = readFileSync("scripts/vercel-build.mjs", "utf8");
  const releaseWorkflow = readFileSync(".github/workflows/release-database.yml", "utf8");
  const releaseScript = readFileSync("scripts/db-release.mjs", "utf8");

  const unitIndex = buildScript.indexOf('run(yarn, ["test:unit"])');
  const phase6Index = buildScript.indexOf('run(yarn, ["quality:phase6"])');
  const nextBuildIndex = buildScript.indexOf('run(executable("next"), ["build"])');

  assert.equal(packageJson.scripts?.["vercel-build"], "node scripts/vercel-build.mjs");
  assert.match(buildScript, /const isProductionDeployment = process\.env\.VERCEL_ENV === "production"/);
  assert.doesNotMatch(buildScript, /process\.env\.(?:DATABASE_URL|DIRECT_URL)\s*=/);
  assert.match(buildScript, /validate-production-env/);
  assert.ok(unitIndex >= 0, "unit gate must exist before the deploy artifact is built");
  assert.ok(phase6Index > unitIndex, "release gate must follow unit tests");
  assert.ok(nextBuildIndex > phase6Index, "the deploy artifact must build after all quality gates");

  // Vercel may run only the explicitly isolated Preview fixture flow. Production
  // schema changes stay in the separately approved GitHub Actions release workflow.
  assert.doesNotMatch(buildScript, /reconcile-production-migrations\.mjs|database-doctor\.ts/);
  assert.doesNotMatch(buildScript, /if \(isProductionDeployment\) \{/);
  assert.match(buildScript, /BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP/);
  assert.match(buildScript, /VERCEL_ENV !== "preview"/);
  assert.doesNotMatch(buildScript, /migrate", "reset|db", "push|db:repair/);

  assert.match(releaseWorkflow, /workflow_dispatch:/);
  assert.match(releaseWorkflow, /reviewed-and-approved/);
  assert.match(releaseWorkflow, /environment: production-database/);
  assert.match(releaseWorkflow, /run: yarn db:release/);
  assert.match(releaseWorkflow, /secrets\.DATABASE_URL/);
  assert.match(releaseWorkflow, /secrets\.DIRECT_URL/);
  assert.doesNotMatch(releaseWorkflow, /migrate reset|db push|prisma db seed/i);

  assert.equal(packageJson.scripts?.["db:release"], "node scripts/db-release.mjs");
  assert.match(releaseScript, /DATABASE_RELEASE_APPROVED === "true"/);
  assert.match(releaseScript, /\["migrate", "deploy"\]/);
  assert.match(releaseScript, /database-doctor\.ts/);
  assert.match(releaseScript, /verify-public-data-api-lockdown/);
  assert.match(releaseScript, /check-service-consultation-schema/);
  assert.match(releaseScript, /repair-personal-workspace-provisioning/);
  assert.match(releaseScript, /repair-legacy-card-transfer-billing-workspaces/);
  assert.match(releaseScript, /\["migrate", "status"\]/);
  assert.doesNotMatch(releaseScript, /migrate reset|db push|prisma db seed/i);
  assert.equal(packageJson.scripts?.release, "yarn db:release");
});

test("demo seed refuses production and requires an explicit remote-database acknowledgement", () => {
  const seed = readFileSync("prisma/seed.ts", "utf8");

  assert.match(seed, /VERCEL_ENV === "production"/);
  assert.match(seed, /NODE_ENV === "production"/);
  assert.match(seed, /ALLOW_DESTRUCTIVE_SEED/);
  assert.match(seed, /I_UNDERSTAND_THIS_WIPES_DATA/);
  assert.match(seed, /assertDestructiveSeedIsAllowed\(\);[\s\S]*await wipe\(\)/);
});

test("Hamrahi list API always returns a JSON error response", () => {
  const route = readFileSync("app/api/hamrahi/route.ts", "utf8");
  const page = readFileSync("app/hamrahi/page.tsx", "utf8");
  const client = readFileSync("app/hamrahi/HamrahiListClient.tsx", "utf8");

  assert.match(route, /DATABASE_MIGRATION_REQUIRED/);
  assert.match(route, /NextResponse\.json/);
  assert.match(page, /HamrahiListClient/);
  assert.match(client, /readJsonResponse/);
});
