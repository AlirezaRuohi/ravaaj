import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path) => readFileSync(path, "utf8");

test("admin comment cards show source titles, deep links, reply list and user hover tooltip", () => {
  const view = source("app/admin/_components/CommentAdminClient.tsx");
  assert.match(view, /محل ثبت این گفت‌وگو/);
  assert.match(view, /مشاهده مستقیم کامنت در سایت/);
  assert.match(view, /replyCount/);
  assert.match(view, /record\.replies/);
  assert.match(view, /AdminUserIdTooltip/);
});

test("comment list API includes five most recent replies with parent identity and source", () => {
  const sourceText = source("lib/admin/core-entity-query.ts");
  assert.match(sourceText, /replies: \{/);
  assert.match(sourceText, /take: 5/);
  assert.match(sourceText, /entitySlug: entity\?\.slug/);
  assert.match(sourceText, /replyCount: row\._count\.replies/);
});

test("public discussion deep link points to canonical product, campaign or need slug", () => {
  const util = source("lib/admin/comment-destination.ts");
  assert.match(util, /\?discussion=/);
  assert.match(util, /#discussion-/);
  assert.match(util, /encodeURIComponent\(slug\)/);
});

test("user tooltip loads asynchronously with progress and handles errors without leaking contact details", () => {
  const tip = source("app/admin/_components/AdminUserIdTooltip.tsx");
  const api = source("app/api/admin/user-display-name/route.ts");
  assert.match(tip, /در حال دریافت اطلاعات کاربر/);
  assert.match(tip, /animate-spin/);
  assert.match(tip, /activeRequests/);
  assert.match(tip, /getUserName\(id\)/);
  assert.match(tip, /دریافت نام کاربر ناموفق بود/);
  assert.match(api, /getAdminSession/);
  assert.match(api, /checkSlugAccess/);
  assert.match(api, /name: true, username: true/);
  assert.doesNotMatch(api, /phone: true|email: true/);
});

test("IDs in admin tables and user cards share the same tooltip component", () => {
  for (const file of [
    "app/admin/_components/CommentAdminClient.tsx",
    "app/admin/_components/AdminInlineComments.tsx",
    "app/admin/_components/UserAdminClient.tsx",
    "app/admin/_components/AdminPrimitives.tsx",
    "app/admin/_components/OperationalDetailPanels.tsx",
    "app/admin/_components/ProductAdminClient.tsx",
    "app/admin/_components/SupportCaseAdminClient.tsx",
  ]) assert.match(source(file), /<AdminUserIdTooltip/);
});
