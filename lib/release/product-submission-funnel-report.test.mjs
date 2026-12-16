import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

async function loadReport(rows) {
  const intercepted = [];
  const source = await read("../product-analytics/submission-funnel.ts");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const prisma = {
    $queryRaw(parts, ...params) {
      intercepted.push({ text: parts.join("?"), params });
      return Promise.resolve(rows);
    },
  };
  const dependencies = {
    "@prisma/client": { Prisma: { sql: (parts, ...values) => ({ parts, values }), join: (items) => items } },
    "@/lib/db/prisma": { prisma },
  };
  const runtimeModule = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => {
      assert.ok(Object.hasOwn(dependencies, name), `Unexpected report dependency: ${name}`);
      return dependencies[name];
    },
    runtimeModule, runtimeModule.exports,
  );
  return { run: runtimeModule.exports.getProductSubmissionFunnel, intercepted };
}

test("product submission funnel only uses a fixed aggregate window and reports a mature seven-day denominator", async () => {
  const row = (metric, key, quantity) => ({ metric, key, quantity: BigInt(quantity) });
  const { run, intercepted } = await loadReport([
    row("event", "entry_clicked", 5), row("entry", "reached", 3), row("entry", "submitted", 1),
    row("event", "form_started", 4), row("step", "1", 2), row("cohort", "mature", 3),
    row("cohort", "submitted", 1), row("blocker", "phone", 2), row("blocker", "unknown injected value", 80),
  ]);
  const asOf = new Date("2026-12-03T00:00:00.000Z");
  const report = await run(asOf);
  assert.equal(intercepted.length, 1);
  const [{ text, params }] = intercepted;
  assert.match(text, /source = 'product_submission_form'/);
  assert.match(text, /metadata->>'mode' IN \('create', 'draft'\)/);
  assert.match(text, /count\(DISTINCT "sessionKey"\)/);
  assert.match(text, /sent_at >= draft_at AND sent_at <= draft_at \+ interval '168 hours'/);
  assert.deepEqual(params.slice(0, 4), [
    new Date("2026-11-03T00:00:00.000Z"), asOf, "2026-11-03T00:00:00.000Z", "2026-11-26T00:00:00.000Z",
  ]);
  assert.deepEqual(report.entry, { clicked: 5, reached: 3, submitted: 1 });
  assert.equal(report.steps[1].count, 2);
  assert.equal(report.matureDrafts, 3);
  assert.equal(report.submittedInSevenDays, 1);
  assert.equal(report.conversion, 1 / 3);
  assert.deepEqual(report.blockers.map(({ key }) => key), ["phone"]);
  assert.ok(report.hasSessionData);
});

test("empty report is not shown as zero percent; the admin page mounts the permission-gated panel", async () => {
  const { run } = await loadReport([]);
  const report = await run(new Date("2026-12-03T00:00:00.000Z"));
  assert.equal(report.conversion, null);
  assert.equal(report.hasSessionData, false);
  const panel = await read("../../app/admin/products/_components/ProductSubmissionFunnelPanel.tsx");
  const page = await read("../../app/admin/products/page.tsx");
  assert.match(page, /<ProductSubmissionFunnelPanel \/>/);
  assert.match(panel, /!admin \|\| !hasPermission\(admin, "view.analytics.products"\) \|\| !hasPermission\(admin, "products.view"\)/);
  assert.ok(panel.indexOf("return null;") < panel.indexOf("await getProductSubmissionFunnel()"));
  assert.match(panel, /داده کافی نیست/);
});
