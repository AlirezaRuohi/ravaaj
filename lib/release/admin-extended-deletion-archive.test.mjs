import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (name) => readFileSync(name, "utf8");

test("comment and other content delete flows stage in unified archive", () => {
  const route = source("app/api/admin/[[...route]]/route.ts");
  const archive = source("lib/admin/deletion-archive.ts");
  const extra = source("lib/admin/deletion-archive-extended.ts");
  assert.match(route, /id && isArchiveKind\(slug\)/);
  assert.match(route, /tail === "replies" && childId/);
  for (const kind of ["comments", "replies", "tickets", "complaints", "needs", "campaigns"])
    assert.ok(extra.includes(`"${kind}"`));
  assert.match(archive, /stageExtendedDeletion/);
  assert.match(archive, /manageExtendedDeletion/);
  assert.match(source("app/api/admin/blog/[id]/route.ts"), /stageDeletion\("blog"/);
  assert.match(source("app/api/admin/content-categories/route.ts"), /stageDeletion\("categories"/);
  assert.match(extra, /discussionReply\.delete/);
  assert.match(extra, /discussionReply\.create/);
});

test("permanent deletion requires superadmin, explicit confirmation and protects related content", () => {
  const route = source("app/api/admin/deletion-archive/route.ts");
  const extra = source("lib/admin/deletion-archive-extended.ts");
  assert.match(route, /isSuperAdmin\(session\)/);
  assert.match(route, /body\.confirm !== "حذف دائمی"/);
  assert.match(extra, /prisma\.payment\.count/);
  assert.match(extra, /prisma\.campaignOrder\.count/);
  assert.match(extra, /discussion\.delete/);
  assert.match(extra, /archivedReplies/);
});

test("generic admin delete actions cannot bypass the archive", () => {
  const store = source("lib/admin/store.ts");
  const route = source("app/api/admin/[[...route]]/route.ts");
  assert.match(store, /async function deleteRecord\(entity: EntityKind, id: string, params: ActionParams\)/);
  assert.match(store, /stageDeletion\(/);
  assert.match(store, /params\.nextStatus === "removed"/);
  assert.match(route, /ARCHIVE_DELETE_REQUIRED/);
  assert.match(route, /checkSlugAccess\(session, String\(entity\), "delete"\)/);
});

test("archive categories, reply removal and user-facing labels match actual behavior", () => {
  const list = source("app/admin/_components/DeletionArchiveClient.tsx");
  const comments = source("app/admin/_components/CommentAdminClient.tsx");
  const tickets = source("app/admin/_components/SupportCaseAdminClient.tsx");
  assert.match(list, /comments: MessageSquare/);
  assert.match(list, /replies: MessageCircle/);
  assert.match(comments, /replyParentId/);
  assert.match(comments, /حذف پاسخ/);
  assert.match(tickets, /انتقال تیکت به بایگانی/);
  assert.doesNotMatch(tickets, /حذف نمایشی/);
});

test("old removed records can be explicitly imported by the superadmin and unsupported deletions fail closed", () => {
  const archive = source("lib/admin/deletion-archive-extended.ts");
  const api = source("app/api/admin/deletion-archive/route.ts");
  const route = source("app/api/admin/[[...route]]/route.ts");
  assert.match(archive, /importLegacyDeletions/);
  assert.match(api, /action === "import_legacy"/);
  assert.match(api, /isSuperAdmin\(session\)/);
  assert.match(route, /حذف این نوع رکورد هنوز به بایگانی متصل نشده/);
});
