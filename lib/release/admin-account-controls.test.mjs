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

test("admin user identity fields are optional for edits but one is required for new users", async () => {
  const store = await read("lib/admin/store.ts");
  const client = await read("app/admin/_components/UserAdminClient.tsx");
  assert.match(store, /normalizeOptionalAdminPhone/);
  assert.match(store, /if \(!phone && !email\)/);
  assert.match(client, /drawerMode === "create" && !form\.phone\.trim\(\) && !form\.email\.trim\(\)/);
  assert.match(client, /برای ویرایش کاربر موجود/);
});

test("email-only admin users do not query a null phone as a duplicate", async () => {
  const store = await read("lib/admin/store.ts");
  assert.match(store, /phone \? \{ phone \} : null/);
});

test("soft-deleted users with only one contact identity remain editable", async () => {
  const store = await read("lib/admin/store.ts");
  const route = await read("app/api/admin/[[...route]]/route.ts");
  const listClient = await read("app/admin/_components/UserAdminClient.tsx");
  const detailClient = await read("app/admin/_components/UserDetailClient.tsx");

  const updateStart = store.indexOf("export async function updateAdminUser");
  const updateEnd = store.indexOf("export async function deleteAdminUser", updateStart);
  const updateUser = store.slice(updateStart, updateEnd);

  assert.ok(updateStart >= 0 && updateEnd > updateStart, "updateAdminUser implementation must be present");
  assert.doesNotMatch(updateUser, /status\s*===\s*["']removed["']|!phone\s*&&\s*!email/);
  assert.match(route, /changedUserSensitiveFields\(body, current, SENSITIVE_USER_UPDATE_FIELDS\)/);
  assert.match(listClient, /record\.phoneVerified \?\? record\.phoneVerifiedAt/);
  assert.match(listClient, /record\.emailVerified \?\? record\.emailVerifiedAt/);
  assert.match(listClient, /onClick=\{\(\) => onEdit\(user\)\}/);
  assert.doesNotMatch(listClient, /disabled=\{[^}]*status[^}]*removed/);
  assert.match(detailClient, /setEditing\(\(current\) => !current\)/);
  assert.doesNotMatch(detailClient, /status\s*===\s*["']removed["'][^\n]*setEditing/);
});
