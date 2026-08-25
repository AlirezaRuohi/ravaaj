import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// `URL.pathname` keeps the leading slash of `/C:/…` on Windows, which turns
// every `join()` below into an unusable `C:\C:\…` path.
const rootPath = fileURLToPath(new URL("../../", import.meta.url));
const ignored = ["node_modules", ".next", "prisma/migrations", "docker"];

function files(dir) {
  const result = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const rel = relative(rootPath, path).replaceAll("\\", "/");
    if (ignored.some((item) => rel === item || rel.startsWith(`${item}/`))) continue;
    const stat = statSync(path);
    if (stat.isDirectory()) result.push(...files(path));
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) result.push(path);
  }
  return result;
}

test("only WalletLedgerService mutates WalletAccount balances", () => {
  const violations = [];
  for (const path of files(rootPath)) {
    const rel = relative(rootPath, path).replaceAll("\\", "/");
    if (rel === "lib/wallet/ledger-service.ts" || rel.endsWith(".test.ts") || rel.endsWith(".test.mjs")) continue;
    const source = readFileSync(path, "utf8");
    if (/walletAccount\.(?:update|updateMany|upsert|create)/.test(source)) violations.push(rel);
  }
  assert.deepEqual(violations, []);
});

test("legacy User.credit has no application write path", () => {
  const violations = [];
  for (const path of files(rootPath)) {
    const rel = relative(rootPath, path).replaceAll("\\", "/");
    if (rel.endsWith(".test.ts") || rel.endsWith(".test.mjs")) continue;
    const source = readFileSync(path, "utf8");
    if (/\bcredit\s*:\s*(?:0|\{\s*(?:increment|decrement|set))/.test(source) && !rel.includes("_mock/")) violations.push(rel);
  }
  assert.deepEqual(violations, []);
});

test("credit is not a PaymentMethod anymore", () => {
  const schema = readFileSync(join(rootPath, "prisma/schema.prisma"), "utf8");
  const paymentMethod = schema.match(/enum PaymentMethod\s*\{[\s\S]*?\}/)?.[0] ?? "";
  assert.doesNotMatch(paymentMethod, /^\s*credit\s*$/m);
});
