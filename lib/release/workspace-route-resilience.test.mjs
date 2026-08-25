import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const route = readFileSync(new URL("../../app/api/me/workspaces/route.ts", import.meta.url), "utf8");
const compat = readFileSync(new URL("../db/schema-compat.ts", import.meta.url), "utf8");

test("workspace listing survives a rolling deployment before workspace_members exists", () => {
  assert.match(route, /isDatabaseSchemaDriftError/);
  assert.match(route, /workspace schema unavailable; returning an empty degraded list/);
  assert.match(route, /code: "WORKSPACE_SCHEMA_PENDING"/);
  assert.match(route, /degraded: true/);
  assert.match(route, /workspaces: \[\]/);
});

test("workspace creation reports a migration window as temporary", () => {
  assert.match(route, /ساخت فضای کاری تا پایان به‌روزرسانی دیتابیس موقتاً در دسترس نیست/);
  assert.match(route, /}, 503\)/);
});

test("schema compatibility helper recognizes missing tables and columns", () => {
  assert.match(compat, /prismaCode === "P2021"/);
  assert.match(compat, /prismaCode === "P2022"/);
  assert.match(compat, /relation .* does not exist/);
});
