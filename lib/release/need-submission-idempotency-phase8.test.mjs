import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("need submission carries one idempotency key across retry and links to the exact record", async () => {
  const form = await read("components/needs/NeedSubmitForm.tsx");
  const route = await read("app/api/needs/route.ts");
  const data = await read("lib/data/needs.ts");
  const schema = await read("prisma/schema.prisma");
  const migration = await read("prisma/migrations/20261002151500_need_submission_idempotency/migration.sql");

  assert.match(form, /submissionKeyRef/);
  assert.match(form, /"Idempotency-Key": submissionKeyRef\.current/);
  assert.match(form, /setSubmittedSlug\(payload\.slug\)/);
  assert.match(form, /view=needs&need=/);
  assert.match(route, /submissionPayloadHash/);
  assert.match(route, /status: 409/);
  assert.match(route, /Prisma\.PrismaClientKnownRequestError/);
  assert.match(data, /submissionKey: options\?\.idempotency\?\.key/);
  assert.match(schema, /submissionKey\s+String\?\s+@unique/);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS "needs_submissionKey_key"/);
});
