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

test("Vercel production build only performs guarded idempotent database repair", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
    scripts?: Record<string, string>;
  };
  const buildScript = readFileSync("scripts/vercel-build.mjs", "utf8");
  const repairScript = packageJson.scripts?.["db:repair"] ?? "";

  assert.equal(packageJson.scripts?.["vercel-build"], "node scripts/vercel-build.mjs");
  assert.match(buildScript, /VERCEL_ENV === "production"/);
  assert.match(buildScript, /SKIP_AUTO_DB_REPAIR/);
  assert.doesNotMatch(buildScript, /DATABASE_URL|DIRECT_URL/);
  assert.match(buildScript, /validate-production-env/);

  const productionGuard = buildScript.indexOf(
    "if (isProductionDeployment && !skipAutomaticDatabaseRepair)",
  );
  const repairCall = buildScript.indexOf('run(yarn, ["db:repair"])');
  const guardedElse = buildScript.indexOf("} else if (isProductionDeployment)", productionGuard);

  assert.ok(productionGuard >= 0, "automatic repair must have an explicit production guard");
  assert.ok(repairCall > productionGuard, "database repair must run inside the production guard");
  assert.ok(guardedElse > repairCall, "database repair must not escape into preview or local builds");

  assert.match(repairScript, /prisma migrate deploy/);
  assert.match(repairScript, /database-doctor/);
  assert.doesNotMatch(repairScript, /migrate reset|db push|seed/i);
  assert.doesNotMatch(buildScript, /migrate reset|db push|prisma\/seed|ALLOW_DESTRUCTIVE_SEED/i);
  assert.match(packageJson.scripts?.release ?? "", /db:repair|prisma migrate deploy/);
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
  const client = readFileSync("app/hamrahi/page.tsx", "utf8");

  assert.match(route, /DATABASE_MIGRATION_REQUIRED/);
  assert.match(route, /NextResponse\.json/);
  assert.match(client, /readJsonResponse/);
});
