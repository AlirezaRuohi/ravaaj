import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (name) => readFileSync(name, "utf8");

test("comment and other content delete flows stage in unified archive", () => {
  const route = source("app/api/admin/[[...route]]/route.ts");
  const archive = source("lib/admin/deletion-archive.ts");
  const extra = source("lib/admin/deletion-archive-extended.ts");
  assert.match(route, /stageDeletion\("ticketMessages"/);
  assert.match(route, /stageDeletion\("replies"/);
  assert.match(route, /id && isArchiveKind\(slug\)/);
  assert.doesNotMatch(route, /deleteAdminTicketMessage|deleteAdminComment|deleteAdminTicket\(/);
  assert.ok(route.indexOf('if (slug === "tickets" && id && tail === "messages" && childId)') < route.indexOf("if (id && isArchiveKind(slug)"));
  for (const kind of ["comments", "replies", "tickets", "ticketMessages", "complaints", "needs", "campaigns", "referralLinks"])
    assert.ok(extra.includes(`"${kind}"`));
  assert.match(archive, /stageExtendedDeletion/);
  assert.match(archive, /manageExtendedDeletion/);
  assert.match(source("app/api/admin/blog/[id]/route.ts"), /stageDeletion\("blog"/);
  assert.match(source("app/api/admin/content-categories/route.ts"), /stageDeletion\("categories"/);
  assert.match(extra, /discussionReply\.delete/);
  assert.match(extra, /discussionReply\.create/);
  assert.match(extra, /supportMessage\.updateMany/);
  assert.match(source("lib/admin/ticket-purge.ts"), /supportMessage\.deleteMany/);
  assert.match(extra, /referralLinkVisit\.count/);
  assert.match(extra, /referralLinkSignup\.count/);
  assert.match(extra, /discussionReport\.count/);
  assert.match(extra, /campaignChildren/);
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
  assert.match(extra, /ticketMessage/);
  assert.match(extra, /purgeArchivedTicket/);
  assert.match(source("lib/admin/ticket-purge.ts"), /notificationEvent\.deleteMany/);
  assert.match(source("lib/admin/deletion-archive-purge-plan.ts"), /analyticsEvents: true/);
  assert.match(source("lib/admin/deletion-archive-purge-plan.ts"), /campaignOrders: true/);
  assert.match(source("lib/admin/deletion-archive-purge-plan.ts"), /workspaceMemberships: true/);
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
  assert.match(list, /ticketMessages: MessageSquare/);
  assert.match(list, /referralLinks: Link2/);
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

test("media moderation and referral-link deletion use the unified archive without destroying history", () => {
  const mediaRoute = source("app/api/admin/media/[id]/moderate/route.ts");
  const mediaModeration = source("lib/media/moderation.ts");
  const referralRoute = source("app/api/admin/referral-links/route.ts");
  const referralStore = source("lib/auth/referral-links.ts");
  assert.match(mediaRoute, /checkSlugAccess\(admin, "media", "delete"\)/);
  assert.match(mediaModeration, /stageDeletion\("media"/);
  assert.match(referralRoute, /stageDeletion\("referralLinks"/);
  assert.match(referralStore, /data: \{ status: "deleted" \}/);
  assert.doesNotMatch(referralStore, /referralLinkVisit\.deleteMany|referralLinkSignup\.deleteMany/);
});

test("removed comments and tickets are hidden from the operational lists", () => {
  const query = source("lib/admin/core-entity-query.ts");
  assert.match(query, /moderationStatus: options\.status && options\.status !== "all" && options\.status !== "removed" \? options\.status : \{ not: "removed" \}/);
  assert.match(query, /status: options\.status && options\.status !== "all" && options\.status !== "removed" \? options\.status : \{ not: "removed" \}/);
});

test("archive page permissions include the new support and referral archive categories", () => {
  const rbac = source("lib/auth/admin-rbac.ts");
  const api = source("app/api/admin/deletion-archive/route.ts");
  assert.match(rbac, /"comments\.view"/);
  assert.match(rbac, /"tickets\.manage"/);
  assert.match(rbac, /"growth\.manage"/);
  assert.match(api, /kind === "ticketMessages" \? "tickets"/);
  assert.match(api, /kind === "referralLinks"/);
});

test("removed needs and campaigns stay out of the operational content lists", () => {
  const content = source("lib/admin/content-management.ts");
  const products = source("lib/admin/product-management.ts");
  assert.match(content, /Object\.values\(ReviewStatus\)\.includes\(status as ReviewStatus\) && status !== ReviewStatus\.removed/);
  assert.match(products, /status: \{ not: ReviewStatus\.removed \}/);
});
