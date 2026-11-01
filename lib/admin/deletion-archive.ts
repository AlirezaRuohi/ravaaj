import { Prisma, ReviewStatus } from "@prisma/client";
import { EXTRA_KINDS, isExtraKind, stageExtendedDeletion, manageExtendedDeletion } from "@/lib/admin/deletion-archive-extended";
import { prisma } from "@/lib/db/prisma";
import { deleteAdminProduct } from "@/lib/admin/product-management";
import { deleteAdminUser } from "@/lib/admin/store";
import { deleteMediaAsset } from "@/lib/admin/media-management";
import { writeAdminAudit } from "@/lib/admin/audit-service";

export const ARCHIVE_ENTITY = "deletionArchive";
export const KINDS = ["products", "media", "users", ...EXTRA_KINDS] as const;
export type ArchiveKind = (typeof KINDS)[number];
export type Actor = { actorAdminId: string; actorEmail: string; ipAddress?: string; userAgent?: string };
type Result = { ok: true; message: string; data?: Record<string, unknown> } | { ok: false; status: number; error: string };
type Snapshot = {
  kind: ArchiveKind; id: string; title: string; status: string; reason: string; archivedAt: string; by: string;
  reviewStatus?: string; visibility?: string; deletedAt?: string | null; retentionUntil?: string | null;
};
const keyOf = (kind: ArchiveKind, id: string) => kind + ":" + id;
const obj = (x: unknown): Record<string, unknown> => x && typeof x === "object" && !Array.isArray(x) ? x as Record<string, unknown> : {};
const text = (x: unknown) => typeof x === "string" ? x.trim() : "";
const date = (x: unknown): Date | null => {
  const value = text(x);
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime()) ? parsed : null;
};
export function isArchiveKind(value: string): value is ArchiveKind { return (KINDS as readonly string[]).includes(value); }
function errorResult(error: unknown): Result {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (code === "P2003" || code === "P2014") return { ok: false, status: 409, error: "این رکورد وابستگی داده‌ای دارد و حذف دائمی آن بدون بررسی وابستگی‌ها مجاز نیست." };
  if (code === "P2025") return { ok: false, status: 409, error: "رکورد تغییر کرده است؛ صفحه را دوباره بارگذاری کن." };
  throw error;
}
async function audit(actor: Actor, actionType: string, row: Snapshot, reason = row.reason) {
  await writeAdminAudit(actor, {
    actionType, targetEntity: row.kind, targetId: row.id,
    before: { status: row.status },
    after: { action: actionType, archive: keyOf(row.kind, row.id) },
    reason,
  });
}

export async function stageDeletion(kind: ArchiveKind, lookup: string, actor: Actor, reason: string, forceDetach = false): Promise<Result> {
  if (isExtraKind(kind)) return stageExtendedDeletion(kind, lookup, actor, reason);
  if (reason.trim().length < 5 || reason.trim().length > 1200) return { ok: false, status: 400, error: "دلیل حذف باید بین ۵ تا ۱۲۰۰ نویسه باشد." };
  const id = lookup.trim();
  if (!id) return { ok: false, status: 400, error: "شناسه معتبر نیست." };
  const base = { kind, reason: reason.trim(), archivedAt: new Date().toISOString(), by: actor.actorAdminId };
  let snapshot: Snapshot;
  if (kind === "products") {
    const p = await prisma.product.findFirst({ where: { OR: [{ id }, { slug: id }] }, select: { id: true, title: true, status: true } });
    if (!p) return { ok: false, status: 404, error: "محصول پیدا نشد." };
    if (p.status === "removed") return { ok: false, status: 409, error: "این محصول قبلاً حذف شده است." };
    snapshot = { ...base, id: p.id, title: p.title, status: p.status };
  } else if (kind === "users") {
    const u = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, username: true, status: true, adminAccount: { select: { id: true } } } });
    if (!u) return { ok: false, status: 404, error: "کاربر پیدا نشد." };
    if (u.adminAccount) return { ok: false, status: 409, error: "حساب مرتبط با ادمین از این مسیر قابل حذف نیست." };
    if (u.status === "removed") return { ok: false, status: 409, error: "این کاربر قبلاً حذف شده است." };
    snapshot = { ...base, id: u.id, title: u.name || u.username || u.id, status: u.status };
  } else {
    const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "mediaAssets", recordId: id } } });
    if (!rec) return { ok: false, status: 404, error: "رسانه پیدا نشد." };
    const data = obj(rec.data);
    if (rec.status === "removed" || data.status === "removed") return { ok: false, status: 409, error: "این رسانه قبلاً حذف شده است." };
    snapshot = {
      ...base, id, title: text(data.originalName) || text(data.title) || id,
      status: text(data.status) || rec.status || "pending_review",
      reviewStatus: text(data.reviewStatus) || "pending_review",
      visibility: text(data.publicVisibility) || "hidden",
      deletedAt: text(data.deletedAt) || null, retentionUntil: text(data.retentionUntil) || null,
    };
  }
  const archiveId = keyOf(kind, snapshot.id);
  try {
    await prisma.adminRecord.create({ data: { entity: ARCHIVE_ENTITY, recordId: archiveId, status: "preparing", data: snapshot as unknown as Prisma.InputJsonValue } });
  } catch (err) {
    const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
    if (code === "P2002") return { ok: false, status: 409, error: "این رکورد قبلاً وارد بایگانی یا فرایند حذف شده است." };
    throw err;
  }
  try {
    const mutation = kind === "products"
      ? await deleteAdminProduct(snapshot.id, actor)
      : kind === "users"
        ? await deleteAdminUser(snapshot.id, actor, reason, "soft")
        : await deleteMediaAsset(snapshot.id, { mode: "soft", reason, forceDetach }, { ...actor, uploadedByType: "admin" });
    if (!mutation.ok) {
      await prisma.adminRecord.deleteMany({ where: { entity: ARCHIVE_ENTITY, recordId: archiveId, status: "preparing" } });
      return { ok: false, status: mutation.status, error: mutation.error };
    }
    if (kind === "media") {
      const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "mediaAssets", recordId: snapshot.id } } });
      if (rec) await prisma.adminRecord.update({ where: { id: rec.id }, data: { data: { ...obj(rec.data), retentionUntil: null } as Prisma.InputJsonValue } });
      await prisma.mediaAsset.updateMany({ where: { id: snapshot.id }, data: { retentionUntil: null } });
    }
    await prisma.adminRecord.update({ where: { entity_recordId: { entity: ARCHIVE_ENTITY, recordId: archiveId } }, data: { status: "archived" } });
  } catch (error) {
    const removed = kind === "products"
      ? await prisma.product.findUnique({ where: { id: snapshot.id }, select: { status: true } }).then((r) => r?.status === "removed")
      : kind === "users"
        ? await prisma.user.findUnique({ where: { id: snapshot.id }, select: { status: true } }).then((r) => r?.status === "removed")
        : await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "mediaAssets", recordId: snapshot.id } }, select: { status: true } }).then((r) => r?.status === "removed");
    if (removed) {
      await prisma.adminRecord.updateMany({ where: { entity: ARCHIVE_ENTITY, recordId: archiveId, status: "preparing" }, data: { status: "archived" } });
      if (kind === "media") {
        await prisma.mediaAsset.updateMany({ where: { id: snapshot.id }, data: { retentionUntil: null } });
      }
      console.error("Admin archive post-delete recovery", { kind, id: snapshot.id, error });
      return { ok: true, message: "حذف اولیه انجام شد و مورد در بایگانی قرار گرفت؛ جزئیات خطا در لاگ ثبت شد.", data: { archived: true, id: snapshot.id, kind } };
    }
    await prisma.adminRecord.deleteMany({ where: { entity: ARCHIVE_ENTITY, recordId: archiveId, status: "preparing" } });
    console.error("Admin archive deletion failed before status change", { kind, id: snapshot.id, error });
    return { ok: false, status: 503, error: "انتقال به بایگانی تکمیل نشد. بدون تغییر اطلاعات، دوباره تلاش کن." };
  }
  try {
    await audit(actor, "admin_deletion_archived", snapshot);
  } catch (error) {
    console.error("Admin archive audit failed", { kind, id: snapshot.id, error });
  }
  return { ok: true, message: "مورد به بایگانی حذف‌شده‌ها منتقل شد.", data: { archived: true, id: snapshot.id, kind } };
}

export async function listDeletionArchive() {
  const rows = await prisma.adminRecord.findMany({
    where: { entity: ARCHIVE_ENTITY, status: "archived" },
    orderBy: { createdAt: "desc" }, select: { data: true, createdAt: true },
  });
  const items = rows.map((r) => {
    const data = obj(r.data);
    return {
      kind: text(data.kind), id: text(data.id), title: text(data.title),
      status: text(data.status), reason: text(data.reason),
      archivedAt: text(data.archivedAt) || r.createdAt.toISOString(),
      by: text(data.by), legacy: data.legacy === true,
    };
  }).filter((r) => isArchiveKind(r.kind));
  const names: Record<ArchiveKind, string> = { products: "محصولات", media: "رسانه‌ها", users: "کاربران", comments: "کامنت‌ها", replies: "پاسخ‌ها", tickets: "تیکت‌ها", ticketMessages: "پیام‌های تیکت", complaints: "شکایت‌ها", needs: "نیازها", campaigns: "همراهی‌ها", blog: "مقالات", categories: "دسته‌بندی‌ها", referralLinks: "لینک‌های دعوت" };
  const categories = KINDS.map((kind) => ({ kind, title: names[kind], count: items.filter((r) => r.kind === kind).length })).filter((r) => r.count > 0);
  return { categories, items };
}

export async function manageDeletion(kind: ArchiveKind, id: string, action: "restore" | "purge", actor: Actor, reason: string): Promise<Result> {
  if (isExtraKind(kind)) return manageExtendedDeletion(kind, id, action, actor, reason);
  const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: ARCHIVE_ENTITY, recordId: keyOf(kind, id) } } });
  if (!rec || rec.status !== "archived") return { ok: false, status: 404, error: "آیتم بایگانی پیدا نشد." };
  const snapshot = obj(rec.data) as unknown as Snapshot;
  if (snapshot.kind !== kind || snapshot.id !== id) return { ok: false, status: 409, error: "اطلاعات بایگانی سازگار نیست." };
  try {
    if (action === "restore") {
      if (kind === "products") {
        const count = await prisma.$transaction(async (tx) => {
          const updated = await tx.product.updateMany({ where: { id, status: ReviewStatus.removed }, data: { status: snapshot.status as ReviewStatus } });
          if (!updated.count) return 0;
          await tx.adminRecord.delete({ where: { id: rec.id } });
          return updated.count;
        });
        if (!count) return { ok: false, status: 409, error: "وضعیت محصول تغییر کرده و بازیابی ممکن نیست." };
      } else if (kind === "users") {
        const count = await prisma.$transaction(async (tx) => {
          const updated = await tx.user.updateMany({ where: { id, status: "removed" }, data: { status: snapshot.status } });
          if (!updated.count) return 0;
          const overlay = await tx.adminRecord.findUnique({ where: { entity_recordId: { entity: "userAdminProfiles", recordId: id } } });
          if (overlay) await tx.adminRecord.update({ where: { id: overlay.id }, data: { data: { ...obj(overlay.data), status: snapshot.status, restrictionReason: null } as Prisma.InputJsonValue } });
          await tx.adminRecord.delete({ where: { id: rec.id } });
          return updated.count;
        });
        if (!count) return { ok: false, status: 409, error: "وضعیت کاربر تغییر کرده است." };
      } else {
        const success = await prisma.$transaction(async (tx) => {
          const media = await tx.adminRecord.findUnique({ where: { entity_recordId: { entity: "mediaAssets", recordId: id } } });
          if (!media || media.status !== "removed") return false;
          await tx.adminRecord.update({ where: { id: media.id }, data: {
            status: snapshot.status,
            data: { ...obj(media.data), status: snapshot.status, reviewStatus: snapshot.reviewStatus || snapshot.status, publicVisibility: snapshot.visibility || "hidden", deletedAt: snapshot.deletedAt ?? null, retentionUntil: snapshot.retentionUntil ?? null, deleteReason: null } as Prisma.InputJsonValue,
          } });
          await tx.mediaAsset.updateMany({ where: { id }, data: { status: snapshot.status, reviewStatus: snapshot.reviewStatus || snapshot.status, publicVisibility: snapshot.visibility || "hidden", deletedAt: date(snapshot.deletedAt), retentionUntil: date(snapshot.retentionUntil) } });
          await tx.adminRecord.delete({ where: { id: rec.id } });
          return true;
        });
        if (!success) return { ok: false, status: 409, error: "رسانه دیگر قابل بازیابی نیست." };
      }
      await audit(actor, "admin_deletion_restored", snapshot);
      return { ok: true, message: "آیتم با موفقیت بازیابی شد." };
    }
    if (reason.trim().length < 5) return { ok: false, status: 400, error: "برای حذف دائمی، دلیل حداقل ۵ نویسه‌ای بنویس." };
    if (kind === "media") {
      const current = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "mediaAssets", recordId: id } } });
      if (!current || current.status !== "removed") return { ok: false, status: 409, error: "وضعیت رسانه تغییر کرده است." };
      const result = await deleteMediaAsset(id, { mode: "hard", reason }, { ...actor, uploadedByType: "admin" });
      if (!result.ok) return { ok: false, status: result.status, error: result.error };
      await prisma.adminRecord.delete({ where: { id: rec.id } });
    } else if (kind === "products") {
      const product = await prisma.product.findUnique({
        where: { id },
        select: {
          status: true,
          _count: { select: {
            campaigns: true, discussions: true, promotionOrders: true, reactions: true,
            entityInteractions: true, analyticsEvents: true, interactionEvents: true,
            analyticsDaily: true, growthFeedbackForms: true, performanceAlertRules: true,
            specialOffers: true,
          } },
        },
      });
      if (product?.status !== ReviewStatus.removed) throw new Error("ARCHIVE_CHANGED");
      if (Object.values(product._count).some((count) => count > 0)) {
        return { ok: false, status: 409, error: "محصول سابقه همراهی، گفت‌وگو، سفارش، تعامل یا داده تحلیلی متصل دارد؛ حذف دائمی تا تعیین تکلیف همه وابستگی‌ها مسدود است." };
      }
      await prisma.$transaction(async (tx) => {
        const product = await tx.product.findUnique({ where: { id }, select: { status: true } });
        if (product?.status !== ReviewStatus.removed) throw new Error("ARCHIVE_CHANGED");
        await tx.product.delete({ where: { id } });
        await tx.adminRecord.delete({ where: { id: rec.id } });
      });
    } else {
      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          status: true,
          adminAccount: { select: { id: true } },
          creator: { select: { id: true } },
          mergedInto: { select: { id: true } },
          walletAccount: { select: { cashBalance: true, bonusBalance: true, reservedCash: true, reservedBonus: true } },
          _count: { select: {
            products: true, needs: true, campaigns: true, payments: true, campaignOrders: true,
            campaignStopRequests: true, discussionReports: true, discussions: true, replies: true,
            reactions: true, interactions: true, notifications: true, notificationPushSubscriptions: true,
            notificationDeliveries: true, notificationEventsOwned: true, notificationEventsActed: true,
            supportTickets: true, paymentGatewayAccess: true, launchReminders: true, contactMessages: true,
            mediaUploadSessions: true, mediaQuotaLedgers: true, mediaProcessingJobs: true, mediaAssets: true,
            mediaMetricEvents: true, walletTransactions: true, walletReservations: true, createdWorkspaces: true,
            workspaceMemberships: true, workspaceInvitesSent: true, collaborationInvitesSent: true,
            collaborationInvitesReceived: true, publicTeamMemberships: true, productsCreated: true,
            needsCreated: true, campaignsCreated: true, promotionOrdersCreated: true, analyticsEvents: true,
            productAnalyticsEvents: true, productInteractionEvents: true, b2bPurchasesCreated: true,
            needDemandSignals: true, followedWorkspaces: true, passwordResetRequests: true,
            passwordHistories: true, plusGiftGrants: true, growthFeedbackFormsCreated: true,
            growthFeedbackResponses: true, performanceAlertRulesCreated: true, productSpecialOffersCreated: true,
            referrals: true, mergedAccounts: true,
          } },
        },
      });
      if (!user || user.status !== "removed" || user.adminAccount) throw new Error("ARCHIVE_CHANGED");
      const hasMoney = user.walletAccount
        ? [user.walletAccount.cashBalance, user.walletAccount.bonusBalance, user.walletAccount.reservedCash, user.walletAccount.reservedBonus].some((amount) => amount !== 0)
        : false;
      const hasLinkedRecords = Object.values(user._count).some((count) => count > 0);
      if (user.creator || user.mergedInto || hasLinkedRecords || hasMoney) {
        return { ok: false, status: 409, error: "کاربر سابقه محتوایی، مالی، تعاملی، رسانه‌ای یا سازمانی دارد؛ حذف دائمی تا تعیین تکلیف همه وابستگی‌ها مسدود است." };
      }
      await prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({ where: { id }, select: { status: true, adminAccount: { select: { id: true } } } });
        if (user?.status !== "removed" || user.adminAccount) throw new Error("ARCHIVE_CHANGED");
        await tx.user.delete({ where: { id } });
        await tx.adminRecord.deleteMany({ where: { entity: "userAdminProfiles", recordId: id } });
        await tx.adminRecord.delete({ where: { id: rec.id } });
      });
    }
    await audit(actor, "admin_deletion_permanent", snapshot, reason.trim());
    return { ok: true, message: "مورد برای همیشه از بایگانی حذف شد." };
  } catch (err) {
    if (err instanceof Error && err.message === "ARCHIVE_CHANGED") return { ok: false, status: 409, error: "وضعیت رکورد تغییر کرده است." };
    return errorResult(err);
  }
}
