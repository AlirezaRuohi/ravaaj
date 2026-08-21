import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("public header does not cache a timed-out session as logged out", async () => {
  const header = await read("components/layout/PublicHeader.tsx");
  assert.match(header, /timeout\.then\(\(\) => undefined\)/);
  assert.match(header, /initialUser === undefined \? <RavajHeader \/> : <RavajHeader initialUser=\{initialUser\} \/>/);
});

test("admin MFA can be explicitly disabled", async () => {
  const route = await read("app/api/admin/admins/[id]/route.ts");
  assert.match(route, /body\.mfaEnabled === undefined \? before\.mfaEnabled : Boolean\(body\.mfaEnabled\)/);
});

test("user restrictions expose per-capability controls and an explicit save action", async () => {
  const detail = await read("app/admin/_components/UserDetailClient.tsx");
  assert.match(detail, /const RESTRICTION_OPTIONS = \[/);
  assert.match(detail, /type="checkbox" checked=\{checked\}/);
  assert.match(detail, /ذخیره محدودیت‌ها/);
  assert.match(detail, /form\.restrictions\.length \? "limited"/);
});
