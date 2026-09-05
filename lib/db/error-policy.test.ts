import assert from "node:assert/strict";
import test from "node:test";
import { databaseFailure } from "./error-policy";
import { isDatabaseSchemaDriftError } from "./schema-compat";

test("schema drift is recognized for delegates and raw SQL", () => {
  for (const error of [{ code: "P2021" }, { code: "P2022" }, ...["42P01", "42703", "42804", "42883"].map(code => ({ code: "P2010", meta: { code } }))]) {
    assert.equal(databaseFailure(error)?.status, 503);
    assert.equal(databaseFailure(error)?.body.code, "DATABASE_SCHEMA_PENDING");
  }
});
test("missing domain objects and query text cannot trigger a schema fallback", () => {
  assert.equal(isDatabaseSchemaDriftError(new Error("User does not exist")), false);
  assert.equal(isDatabaseSchemaDriftError(new Error('relation "workspaces" does not exist')), true);
  assert.equal(isDatabaseSchemaDriftError(Object.assign(new Error('column "slug" does not exist'), { code: "P2002" })), false);
});
test("raw SQL and delegate failures have matching statuses", () => {
  for (const [code, raw, expected] of [
    ["P2002", "23505", 409], ["P2003", "23503", 409], ["P2034", "40001", 409], ["P1017", "08006", 503],
  ] as const) {
    assert.equal(databaseFailure({ code })?.status, expected);
    assert.deepEqual(databaseFailure({ code }), databaseFailure({ code: "P2010", meta: { code: raw } }));
  }
  assert.equal(databaseFailure({ code: "P2025" })?.status, 404);
  assert.equal(databaseFailure({ errorCode: "P1001" })?.status, 503);
  assert.equal(databaseFailure({ code: "P2024" })?.status, 503);
});
test("public messages never contain internal database diagnostics", () => {
  const error = Object.assign(new Error("password=SECRET SELECT * FROM private_table"), { code: "P2010", meta: { code: "23505" } });
  const result = databaseFailure(error);
  assert.ok(result);
  assert.doesNotMatch(JSON.stringify(result), /SECRET|SELECT|private_table/);
  assert.equal(databaseFailure(new Error("SECRET")), null);
});
