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

test("Vercel production build deploys pending Prisma migrations", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
    scripts?: Record<string, string>;
  };
  const buildScript = readFileSync("scripts/vercel-build.mjs", "utf8");

  assert.equal(packageJson.scripts?.["vercel-build"], "node scripts/vercel-build.mjs");
  assert.match(buildScript, /VERCEL_ENV === "production"/);
  assert.match(buildScript, /\["migrate", "deploy"\]/);
  assert.match(buildScript, /DATABASE_URL/);
  assert.match(buildScript, /DIRECT_URL/);
});

test("Hamrahi list API always returns a JSON error response", () => {
  const route = readFileSync("app/api/hamrahi/route.ts", "utf8");
  const client = readFileSync("app/hamrahi/page.tsx", "utf8");

  assert.match(route, /DATABASE_MIGRATION_REQUIRED/);
  assert.match(route, /NextResponse\.json/);
  assert.match(client, /readJsonResponse/);
});
