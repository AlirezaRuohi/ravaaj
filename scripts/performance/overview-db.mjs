import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1", "Use a local fixture database.");
assert.equal(url.pathname, "/ravaaj_dashboard_qa");
const worktree = path.resolve(process.argv[2] || ".");
const require = createRequire(import.meta.url);
const { PrismaClient } = require(path.join(worktree, "node_modules/@prisma/client"));
const db = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
globalThis.prisma = db;
let queries = [];
db.$on("query", event => queries.push(event.duration));
const samples = [];
(async () => {
  const { dbGetUserOverview } = require(path.join(worktree, "lib/data/overview.ts"));
  const userId = "ravaajqaalpha";
  const scope = { workspaceId: userId + "personal", includeLegacyUserOwned: true };
  for (let i = 0; i < 21; i++) {
    queries = [];
    const start = performance.now();
    const payload = await dbGetUserOverview(userId, scope);
    assert.equal(payload.metrics.products, 1);
    assert.ok(!payload.degraded);
    if (i) samples.push({
      wallMs: Number((performance.now() - start).toFixed(2)),
      statements: queries.length,
      prismaQueryMs: queries.reduce((sum, value) => sum + value, 0),
    });
  }
  fs.writeFileSync(process.argv[3], JSON.stringify({ postgres: "18.6", database: "local fixtures", samples }, null, 2) + "\n");
})().finally(() => db.$disconnect()).catch(error => { console.error(error); process.exitCode = 1; });
