import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("public header keeps public routes cacheable while auth resolves client-side", async () => {
  const header = await read("components/layout/PublicHeader.tsx");
  const hook = await read("lib/hooks/useCurrentUser.ts");
  assert.match(header, /<RavajHeader \/>/);
  assert.doesNotMatch(header, /cookies\(|getCurrentUser|USER_SESSION_COOKIE|next\/headers/);
  assert.match(hook, /fetch\("\/api\/auth\/me"/);
  assert.match(hook, /let inflight: Promise<CurrentUser \| null> \| null = null/);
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

test("user detail is organized into focused tabs without the generic permission banner", async () => {
  const detail = await read("app/admin/_components/UserDetailClient.tsx");
  assert.match(detail, /type DetailTab = "overview" \| "edit" \| "onboarding" \| "security" \| "activity"/);
  assert.match(detail, /DETAIL_TABS/);
  assert.match(detail, /setActiveTab\(nextEditing \? "edit" : "overview"\)/);
  assert.doesNotMatch(detail, /PermissionNotice/);
});

test("admin user creation with no phone or email automatically creates an unclaimed provisional profile", async () => {
  const store = await read("lib/admin/store.ts");
  const client = await read("app/admin/_components/UserAdminClient.tsx");
  assert.match(store, /normalizeOptionalAdminPhone/);
  assert.match(store, /body\.provisionedByAdmin === true \|\| \(!cleanStr\(body\.phone\) && !cleanStr\(body\.email\)\)/);
  assert.match(client, /provisionedByAdmin: isEdit \? form\.provisionedByAdmin : form\.provisionedByAdmin \|\| \(!form\.phone\.trim\(\) && !form\.email\.trim\(\)\)/);
  assert.match(client, /پروفایل موقتِ بدون امکان ورود به طور خودکار ساخته می‌شود/);
  assert.match(client, /اطلاعات تماس اختیاری‌اند و تغییر آن‌ها به معنی تحویل پروفایل/);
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
  assert.match(detailClient, /setEditing\(nextEditing\)/);
  assert.doesNotMatch(detailClient, /status\s*===\s*["']removed["'][^\n]*setEditing/);
});

test("admin management supports linked user promotion, demotion and password visibility", async () => {
  const client = await read("app/admin/_components/AdminManagementClient.tsx");
  const createRoute = await read("app/api/admin/admins/route.ts");
  const updateRoute = await read("app/api/admin/admins/[id]/route.ts");
  const schema = await read("prisma/schema.prisma");
  const query = await read("lib/admin/core-entity-query.ts");

  assert.match(client, /ارتقا از کاربر موجود/);
  assert.match(client, /type=\{showPassword \? "text" : "password"\}/);
  assert.match(client, /aria-label=\{showPassword \? "مخفی کردن رمز" : "نمایش رمز"\}/);
  assert.match(client, /demoteToUser: true/);
  assert.match(createRoute, /userId/);
  assert.match(createRoute, /sourceUser\?\.adminAccount/);
  assert.match(updateRoute, /demoteToUser === true/);
  assert.match(updateRoute, /adminUser\.delete/);
  assert.match(updateRoute, /before\.id === session\.adminId/);
  assert.doesNotMatch(updateRoute, /data: \{ status: "disabled", userId: null \}/);
  assert.match(schema, /userId\s+String\?\s+@unique/);
  assert.match(schema, /adminAccount\s+AdminUser\?/);
  assert.match(query, /adminAccount: null/);
  assert.match(query, /isMissingAdminLinkColumn/);
  assert.match(query, /loadUsers\(false\)/);
});

test("admin profiles are editable and newly created admins must change the initial password", async () => {
  const schema = await read("prisma/schema.prisma");
  const adminsRoute = await read("app/api/admin/admins/route.ts");
  const profileRoute = await read("app/api/admin/auth/profile/route.ts");
  const auth = await read("lib/auth/admin-auth.ts");
  const passwordRoute = await read("lib/auth/admin-password-recovery.ts");
  const layout = await read("app/admin/layout.tsx");
  const account = await read("app/admin/_components/AdminAccountClient.tsx");

  assert.match(schema, /mustChangePassword\s+Boolean\s+@default\(false\)/);
  assert.match(adminsRoute, /mustChangePassword: true/);
  assert.match(adminsRoute, /isMissingFirstLoginColumn/);
  assert.match(adminsRoute, /adminListWithoutFirstLoginSelect/);
  assert.match(adminsRoute, /adminListLegacySelect/);
  assert.match(adminsRoute, /userId: null/);
  assert.match(profileRoute, /admin_profile_updated/);
  assert.match(profileRoute, /data: \{ name, email \}/);
  assert.match(auth, /mustChangePassword: admin\.mustChangePassword/);
  assert.match(auth, /isMissingFirstLoginColumn/);
  assert.match(auth, /legacyAdminAuthSelect/);
  assert.match(passwordRoute, /mustChangePassword: false/);
  assert.match(auth, /export async function revokeAllAdminSessions/);
  assert.match(passwordRoute, /revokeAllAdminSessions\(adminId, "password_changed"\)/);
  assert.match(passwordRoute, /revokeAllAdminSessions\(adminId, "password_recovered"\)/);
  assert.match(passwordRoute, /redis\.eval\(/);
  assert.match(layout, /session\.mustChangePassword/);
  assert.match(account, /برای فعال‌شدن دسترسی پنل/);
});

test("analytics events deduplicate repeated views and promotion counters", async () => {
  const route = await read("app/api/analytics/events/route.ts");
  assert.match(route, /analyticsDedupeKey/);
  assert.match(route, /dedupeTtl/);
  assert.match(route, /NX/);
  assert.match(route, /if \(dedupeKey\) await redis\.del\(dedupeKey\)/);
});
