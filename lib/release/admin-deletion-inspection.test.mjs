import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");

test("archive deletion reports exact blockers without changing records in its inspection path", () => {
  const inspector = read("lib/admin/deletion-archive-inspection.ts");
  assert.match(inspector, /inspectArchivePurgeDependencies/);
  assert.match(inspector, /product\._count/);
  assert.match(inspector, /user\._count/);
  assert.match(inspector, /user\.walletAccount/);
  assert.match(inspector, /findMediaReferences/);
  assert.match(inspector, /discussionReply\.count/);
  assert.match(inspector, /payment\.count/);
  assert.match(inspector, /referralLinkSignup\.count/);
  assert.match(inspector, /status: "blocked"/);
  assert.doesNotMatch(inspector, /prisma\.[a-zA-Z]+\.(?:delete|update|create|upsert)\s*\(/);
});

test("admin purge inspection is super-admin-only and not exposed through ordinary archive listing", () => {
  const route = read("app/api/admin/deletion-archive/route.ts");
  assert.match(route, /url\.searchParams\.get\("inspect"\) === "purge"/);
  assert.match(route, /isSuperAdmin\(session\)/);
  assert.match(route, /canManageArchiveKind\(session, kind, "delete"\)/);
  assert.match(route, /inspectArchivePurgeDependencies\(kind, id\)/);
  assert.match(route, /body\.confirm !== "حذف دائمی"/);
  assert.match(route, /manageDeletion\(body\.kind, body\.id\.trim\(\), action/);
  assert.match(route, /Cache-Control": "private, no-store"/);
});

test("purge dialog renders individual blockers and denies submit while blocked or uninspected", () => {
  const client = read("app/admin/_components/DeletionArchiveClient.tsx");
  assert.match(client, /نتیجه بررسی وابستگی‌های حذف دائمی/);
  assert.match(client, /inspection\.blockers\.map/);
  assert.match(client, /digits\(item\.count\)/);
  assert.match(client, /inspection\.status === "blocked"/);
  assert.match(client, /inspecting \|\| !inspection \|\| inspection\.status === "blocked"/);
  assert.match(client, /onClick=\{closeDialog\}/);
  assert.match(client, /max-h-\[calc\(100dvh-2rem\)\]/);
});
