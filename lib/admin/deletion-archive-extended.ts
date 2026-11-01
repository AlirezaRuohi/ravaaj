import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { deleteAdminComment, deleteAdminComplaint, deleteAdminTicket } from "@/lib/admin/store";
import { deleteAdminCampaign, deleteAdminNeed } from "@/lib/admin/content-management";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { removeBlogArticle } from "@/lib/blog/article-store";
import { deleteContentCategory } from "@/lib/data/content-categories";

export const EXTRA_KINDS = ["comments", "replies", "tickets", "complaints", "needs", "campaigns", "blog", "categories"] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];
export const isExtraKind = (kind: string): kind is ExtraKind => (EXTRA_KINDS as readonly string[]).includes(kind);
type Actor = { actorAdminId: string; actorEmail: string; ipAddress?: string; userAgent?: string };
type Result = { ok: true; message: string; data?: Record<string, unknown> } | { ok: false; status: number; error: string };
type ArchiveSnapshot = {
  kind: ExtraKind; id: string; title: string; status: string; archivedAt: string; reason: string; by: string;
  source?: "core" | "record"; legacy?: boolean; deletedAt?: string | null;
  lifecycleStatus?: string; paymentEnabled?: boolean; recordStatus?: string | null; recordData?: unknown;
  reply?: { discussionId: string; userId: string | null; userName: string | null; userRole: string | null; text: string; createdAt: string };
};
const ENTITY = "deletionArchive";
const recordEntity = (kind: ExtraKind) => kind === "blog" ? "blogArticle" : kind === "categories" ? "contentCategory" : kind;
const key = (kind: ExtraKind, id: string) => kind + ":" + id;
const obj = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const str = (value: unknown) => typeof value === "string" ? value.trim() : "";
const date = (value: unknown): Date | null => { const d = new Date(str(value)); return str(value) && Number.isFinite(d.getTime()) ? d : null; };
const archiveJson = (value: unknown) => value as Prisma.InputJsonValue;
const failure = (err: unknown): Result => {
  const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
  if (code === "P2003" || code === "P2014") return { ok: false, status: 409, error: "این مورد وابستگی ثبت‌شده دارد و حذف دائمی آن مجاز نیست." };
  if (code === "P2025" || err instanceof Error && err.message === "ARCHIVE_CHANGED") return { ok: false, status: 409, error: "رکورد پس از ورود به بایگانی تغییر کرده است." };
  throw err;
};
async function audit(actor: Actor, action: string, snap: ArchiveSnapshot, reason: string) {
  await writeAdminAudit(actor, { actionType: action, targetEntity: snap.kind, targetId: snap.id,
    before: { status: snap.status }, after: { archive: key(snap.kind, snap.id), action },
    reason });
}

export async function stageExtendedDeletion(kind: ExtraKind, lookup: string, actor: Actor, reason: string): Promise<Result> {
  const id = lookup.trim();
  if (!id || id.length > 240) return { ok: false, status: 400, error: "شناسه معتبر نیست." };
  if (reason.trim().length < 5 || reason.trim().length > 1200) return { ok: false, status: 400, error: "دلیل حذف باید بین ۵ تا ۱۲۰۰ نویسه باشد." };
  const base = { kind, reason: reason.trim(), archivedAt: new Date().toISOString(), by: actor.actorAdminId };
  let snap: ArchiveSnapshot;
  if (kind === "comments") {
    const discussion = await prisma.discussion.findUnique({ where: { id }, select: { id: true, question: true, moderationStatus: true, deletedAt: true } });
    if (discussion) snap = { ...base, id, title: discussion.question.slice(0, 110), status: discussion.moderationStatus,
      deletedAt: discussion.deletedAt?.toISOString() ?? null, source: "core", legacy: discussion.moderationStatus === "removed" };
    else {
      const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "comments", recordId: id } } });
      if (!rec) return { ok: false, status: 404, error: "کامنت پیدا نشد." };
      snap = { ...base, id, title: str(obj(rec.data).title) || id, status: rec.status ?? (str(obj(rec.data).status) || "published"),
        recordStatus: rec.status, recordData: rec.data, source: "record", legacy: rec.status === "removed" || str(obj(rec.data).status) === "removed" };
    }
  } else if (kind === "replies") {
    const reply = await prisma.discussionReply.findUnique({ where: { id },
      select: { id: true, discussionId: true, userId: true, userName: true, userRole: true, text: true, createdAt: true } });
    if (!reply) return { ok: false, status: 404, error: "پاسخ پیدا نشد." };
    snap = { ...base, id, title: reply.text.slice(0, 110), status: "published",
      reply: { discussionId: reply.discussionId, userId: reply.userId, userName: reply.userName,
        userRole: reply.userRole, text: reply.text, createdAt: reply.createdAt.toISOString() } };
  } else if (kind === "blog" || kind === "categories") {
    if (kind === "blog" && id.startsWith("legacy:"))
      return { ok: false, status: 409, error: "مقاله قدیمی ثابت از مسیر مدیریت ویرایش می‌شود و در بایگانی رکوردهای قابل بازیابی جای نمی‌گیرد." };
    const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: recordEntity(kind), recordId: id } } });
    if (!rec) return { ok: false, status: 404, error: kind === "blog" ? "مقاله پیدا نشد." : "دسته‌بندی پیدا نشد." };
    const data = obj(rec.data), status = rec.status ?? (str(data.status) || "published");
    snap = { ...base, id, title: str(data.title) || id, status, recordStatus: rec.status,
      recordData: rec.data, source: "record", legacy: status === "removed" };
  } else if (kind === "needs") {
    const need = await prisma.need.findFirst({ where: { OR: [{ id }, { slug: id }] }, select: { id: true, title: true, status: true } });
    if (!need) return { ok: false, status: 404, error: "نیاز پیدا نشد." };
    snap = { ...base, id: need.id, title: need.title, status: need.status, legacy: need.status === "removed" };
  } else if (kind === "campaigns") {
    const campaign = await prisma.campaign.findFirst({ where: { OR: [{ id }, { slug: id }] },
      select: { id: true, title: true, status: true, lifecycleStatus: true, paymentEnabled: true } });
    if (!campaign) return { ok: false, status: 404, error: "همراهی پیدا نشد." };
    snap = { ...base, id: campaign.id, title: campaign.title, status: campaign.status,
      lifecycleStatus: campaign.lifecycleStatus, paymentEnabled: campaign.paymentEnabled, legacy: campaign.status === "removed" };
  } else {
    const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: kind, recordId: id } } });
    const ticket = kind === "tickets"
      ? await prisma.supportTicket.findUnique({ where: { id }, select: { status: true, subject: true } }) : null;
    if (!rec && !ticket) return { ok: false, status: 404, error: kind === "tickets" ? "تیکت پیدا نشد." : "شکایت پیدا نشد." };
    const data = obj(rec?.data);
    const status = kind === "tickets" ? (str(data.status) || rec?.status || ticket?.status || "open") : (rec?.status || str(data.status) || "open");
    snap = { ...base, id, title: str(data.title) || str(data.subject) || ticket?.subject || id, status,
      source: rec ? "record" : "core", recordData: rec?.data, recordStatus: rec?.status,
      legacy: status === "removed" || ticket?.status === "removed" };
  }
  const archiveId = key(kind, snap.id);
  try {
    await prisma.adminRecord.create({ data: { entity: ENTITY, recordId: archiveId, status: "preparing", data: archiveJson(snap) } });
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "P2002")
      return { ok: false, status: 409, error: "این مورد قبلاً در بایگانی ثبت شده است." };
    throw err;
  }
  try {
    if (!snap.legacy) {
      if (kind === "replies") {
        await prisma.$transaction(async (tx) => {
          await tx.discussionReply.delete({ where: { id: snap.id } });
          await tx.adminRecord.update({ where: { entity_recordId: { entity: ENTITY, recordId: archiveId } }, data: { status: "archived" } });
        });
      } else {
        const actorCtx = { actorAdminId: actor.actorAdminId, actorEmail: actor.actorEmail, ipAddress: actor.ipAddress, userAgent: actor.userAgent };
        const result = kind === "comments" ? await deleteAdminComment(snap.id, actorCtx, reason)
          : kind === "tickets" ? await deleteAdminTicket(snap.id, actorCtx, reason)
            : kind === "complaints" ? await deleteAdminComplaint(snap.id, actorCtx, reason)
              : kind === "needs" ? await deleteAdminNeed(snap.id, actorCtx)
                : kind === "campaigns" ? await deleteAdminCampaign(snap.id, actorCtx)
                  : kind === "blog" ? await removeBlogArticle(snap.id, actorCtx).then(() => ({ ok: true as const }))
                    : await deleteContentCategory(snap.id, actorCtx).then(() => ({ ok: true as const }));
        if (!result.ok) {
          await prisma.adminRecord.deleteMany({ where: { entity: ENTITY, recordId: archiveId, status: "preparing" } });
          return { ok: false, status: result.status, error: result.error };
        }
      }
    }
    await prisma.adminRecord.updateMany({ where: { entity: ENTITY, recordId: archiveId, status: "preparing" }, data: { status: "archived" } });
  } catch (err) {
    const changed = kind === "replies" ? !(await prisma.discussionReply.findUnique({ where: { id: snap.id }, select: { id: true } }))
      : kind === "comments" && snap.source === "core" ? (await prisma.discussion.findUnique({ where: { id: snap.id }, select: { moderationStatus: true } }))?.moderationStatus === "removed"
        : kind === "needs" ? (await prisma.need.findUnique({ where: { id: snap.id }, select: { status: true } }))?.status === "removed"
          : kind === "campaigns" ? (await prisma.campaign.findUnique({ where: { id: snap.id }, select: { status: true } }))?.status === "removed"
            : (await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: recordEntity(kind), recordId: snap.id } }, select: { status: true } }))?.status === "removed";
    if (changed || snap.legacy) {
      await prisma.adminRecord.updateMany({ where: { entity: ENTITY, recordId: archiveId, status: "preparing" }, data: { status: "archived" } });
      console.error("Archive recovered after staged mutation", { kind, id: snap.id, error: err });
    } else {
      await prisma.adminRecord.deleteMany({ where: { entity: ENTITY, recordId: archiveId, status: "preparing" } });
      console.error("Archive staging failed", { kind, id: snap.id, error: err });
      return { ok: false, status: 503, error: "انتقال به بایگانی کامل نشد؛ دوباره تلاش کن." };
    }
  }
  try { await audit(actor, "admin_deletion_archived", snap, reason); }
  catch (err) { console.error("Archive audit failed", { kind, id: snap.id, error: err }); }
  return { ok: true, message: snap.legacy ? "حذف قدیمی در بایگانی ثبت شد؛ به دلیل نامشخص بودن وضعیت قبلی، بازیابی آن ممکن نیست." : "مورد به بایگانی حذف‌شده‌ها منتقل شد.",
    data: { kind, id: snap.id, archived: true, legacy: Boolean(snap.legacy) } };
}

export async function importLegacyDeletions(actor: Actor): Promise<{ imported: number; remainingHint: string; skipped: number }> {
  const coreQueries: Array<{ kind: ExtraKind; sql: Prisma.Sql }> = [
    { kind: "comments", sql: Prisma.sql`
      SELECT source."id" AS id FROM "discussions" source
      WHERE source."moderationStatus" = 'removed'
        AND NOT EXISTS (SELECT 1 FROM "admin_records" archived
          WHERE archived."entity" = 'deletionArchive' AND archived."recordId" = 'comments:' || source."id")
      ORDER BY source."id" LIMIT 15
    ` },
    { kind: "needs", sql: Prisma.sql`
      SELECT source."id" AS id FROM "needs" source
      WHERE source."status"::text = 'removed'
        AND NOT EXISTS (SELECT 1 FROM "admin_records" archived
          WHERE archived."entity" = 'deletionArchive' AND archived."recordId" = 'needs:' || source."id")
      ORDER BY source."id" LIMIT 15
    ` },
    { kind: "campaigns", sql: Prisma.sql`
      SELECT source."id" AS id FROM "campaigns" source
      WHERE source."status"::text = 'removed'
        AND NOT EXISTS (SELECT 1 FROM "admin_records" archived
          WHERE archived."entity" = 'deletionArchive' AND archived."recordId" = 'campaigns:' || source."id")
      ORDER BY source."id" LIMIT 15
    ` },
    { kind: "tickets", sql: Prisma.sql`
      SELECT source."id" AS id FROM "support_tickets" source
      WHERE source."status" = 'removed'
        AND NOT EXISTS (SELECT 1 FROM "admin_records" archived
          WHERE archived."entity" = 'deletionArchive' AND archived."recordId" = 'tickets:' || source."id")
      ORDER BY source."id" LIMIT 15
    ` },
  ];
  const overlayQueries: Array<{ kind: ExtraKind; entity: string }> = [
    { kind: "tickets", entity: "tickets" },
    { kind: "complaints", entity: "complaints" },
    { kind: "comments", entity: "comments" },
    { kind: "blog", entity: "blogArticle" },
    { kind: "categories", entity: "contentCategory" },
  ];
  const [core, overlay] = await Promise.all([
    Promise.all(coreQueries.map(async ({ kind, sql }) => ({
      kind, records: await prisma.$queryRaw<Array<{ id: string }>>(sql),
    }))),
    Promise.all(overlayQueries.map(async ({ kind, entity }) => ({
      kind, records: await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT source."recordId" AS id FROM "admin_records" source
        WHERE source."entity" = ${entity} AND source."status" = 'removed'
          AND NOT EXISTS (SELECT 1 FROM "admin_records" archived
            WHERE archived."entity" = 'deletionArchive'
              AND archived."recordId" = ${kind + ":"} || source."recordId")
        ORDER BY source."recordId" LIMIT 15
      `),
    }))),
  ]);
  const candidates = [...new Map([...core, ...overlay]
    .flatMap((batch) => batch.records.map((row) => ({ kind: batch.kind, id: row.id })))
    .map((item) => [key(item.kind, item.id), item])).values()].slice(0, 15);
  let imported = 0, skipped = 0;
  for (const candidate of candidates) {
    try {
      const result = await stageExtendedDeletion(candidate.kind, candidate.id, actor, "ثبت حذف قدیمی در بایگانی مدیریت");
      if (result.ok) imported++;
      else skipped++;
    } catch (error) {
      console.error("Legacy archive import failed", { kind: candidate.kind, id: candidate.id, error });
      skipped++;
    }
  }
  return { imported, skipped, remainingHint: "در هر اجرا حداکثر ۱۵ مورد قبلاً بایگانی‌نشده پردازش می‌شود؛ برای ادامه این عملیات را تکرار کن." };
}

export async function manageExtendedDeletion(kind: ExtraKind, id: string, action: "restore" | "purge", actor: Actor, reason: string): Promise<Result> {
  const archiveId = key(kind, id);
  const rec = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: ENTITY, recordId: archiveId } } });
  if (rec?.status !== "archived") return { ok: false, status: 404, error: "مورد در بایگانی پیدا نشد." };
  const snap = obj(rec.data) as unknown as ArchiveSnapshot;
  if (snap.kind !== kind || snap.id !== id) return { ok: false, status: 409, error: "اطلاعات بایگانی معتبر نیست." };
  if (action === "restore" && snap.legacy) return { ok: false, status: 409, error: "برای این حذف قدیمی، وضعیت پیش از حذف ذخیره نشده است و بازیابی خودکار ممکن نیست." };
  if (action === "purge" && (reason.trim().length < 5 || reason.trim().length > 1200))
    return { ok: false, status: 400, error: "دلیل حذف دائمی باید بین ۵ تا ۱۲۰۰ نویسه باشد." };
  try {
    if (kind === "replies") {
      if (action === "restore") {
        const reply = snap.reply;
        if (!reply) return { ok: false, status: 409, error: "اطلاعات نسخه اصلی پاسخ موجود نیست." };
        await prisma.$transaction(async (tx) => {
          const parent = await tx.discussion.findUnique({ where: { id: reply.discussionId }, select: { id: true, moderationStatus: true } });
          if (!parent || parent.moderationStatus === "removed") throw new Error("ARCHIVE_CHANGED");
          const user = reply.userId ? await tx.user.findUnique({ where: { id: reply.userId }, select: { id: true } }) : null;
          await tx.discussionReply.create({ data: {
            id, discussionId: reply.discussionId, userId: user?.id ?? null, userName: reply.userName,
            userRole: reply.userRole, text: reply.text, createdAt: new Date(reply.createdAt),
          } });
          await tx.adminRecord.delete({ where: { id: rec.id } });
        });
      } else {
        await prisma.adminRecord.delete({ where: { id: rec.id } });
      }
    } else if (kind === "comments") {
      if (action === "purge") {
        const archivedReplies = await prisma.adminRecord.count({
          where: { entity: ENTITY, status: "archived", data: { path: ["reply", "discussionId"], equals: id } },
        });
        if (archivedReplies) return { ok: false, status: 409, error: "ابتدا پاسخ‌های این گفت‌وگو را از بایگانی تعیین تکلیف کن." };
      }
      if (snap.source === "core") {
        await prisma.$transaction(async (tx) => {
          const current = await tx.discussion.findUnique({ where: { id }, select: { moderationStatus: true } });
          if (current?.moderationStatus !== "removed") throw new Error("ARCHIVE_CHANGED");
          if (action === "restore") await tx.discussion.update({ where: { id }, data: {
            moderationStatus: snap.status, deletedAt: date(snap.deletedAt), editedAt: new Date(),
          } });
          else await tx.discussion.delete({ where: { id } });
          if (action === "purge") await tx.adminRecord.deleteMany({ where: { entity: "comments", recordId: id } });
          await tx.adminRecord.delete({ where: { id: rec.id } });
        });
      } else await manageRecordDeletion(kind, id, action, snap, rec.id);
    } else if (kind === "needs" || kind === "campaigns") {
      if (action === "purge") {
        const [discussions, payments, campaigns, orders, signals] = await Promise.all([
          prisma.discussion.count({ where: kind === "needs" ? { needId: id } : { campaignId: id } }),
          prisma.payment.count({ where: kind === "needs" ? { needId: id } : { campaignId: id } }),
          kind === "needs" ? prisma.campaign.count({ where: { needId: id } }) : Promise.resolve(0),
          kind === "campaigns" ? prisma.campaignOrder.count({ where: { campaignId: id } }) : Promise.resolve(0),
          kind === "needs" ? prisma.needDemandSignal.count({ where: { needId: id } }) : Promise.resolve(0),
        ]);
        const monetary = kind === "needs"
          ? await prisma.need.findUnique({ where: { id }, select: { collectedAmount: true } }).then((row) => Boolean(row?.collectedAmount))
          : await prisma.campaign.findUnique({ where: { id }, select: { currentAmount: true, supporterCount: true } })
            .then((row) => Boolean(row?.currentAmount || row?.supporterCount));
        if (discussions || payments || campaigns || orders || signals || monetary) return { ok: false, status: 409, error: "مورد دارای گفت‌وگو، پرداخت، همراهی، مشارکت مالی یا سایر داده‌های متصل است و برای حفظ تاریخچه امکان حذف دائمی ندارد." };
      }
      await prisma.$transaction(async (tx) => {
        if (kind === "needs") {
          const current = await tx.need.findUnique({ where: { id }, select: { status: true } });
          if (current?.status !== ReviewStatus.removed) throw new Error("ARCHIVE_CHANGED");
          if (action === "restore") await tx.need.update({ where: { id }, data: { status: snap.status as ReviewStatus } });
          else await tx.need.delete({ where: { id } });
        } else {
          const current = await tx.campaign.findUnique({ where: { id }, select: { status: true } });
          if (current?.status !== ReviewStatus.removed) throw new Error("ARCHIVE_CHANGED");
          if (action === "restore") await tx.campaign.update({ where: { id }, data: {
            status: snap.status as ReviewStatus, lifecycleStatus: snap.lifecycleStatus ?? "draft", paymentEnabled: snap.paymentEnabled ?? false,
          } });
          else await tx.campaign.delete({ where: { id } });
        }
        await tx.adminRecord.delete({ where: { id: rec.id } });
      });
    } else if (kind === "blog" || kind === "categories") {
      await manageRecordDeletion(kind, id, action, snap, rec.id);
    } else if (kind === "tickets") {
      await prisma.$transaction(async (tx) => {
        const core = await tx.supportTicket.findUnique({ where: { id }, select: { status: true } });
        const overlay = await tx.adminRecord.findUnique({ where: { entity_recordId: { entity: "tickets", recordId: id } } });
        if (core?.status !== "removed" && overlay?.status !== "removed") throw new Error("ARCHIVE_CHANGED");
        if (action === "restore") {
          if (core) await tx.supportTicket.update({ where: { id }, data: { status: snap.status === "removed" ? "open" : snap.status } });
          if (overlay) {
            if (snap.source === "core") await tx.adminRecord.delete({ where: { id: overlay.id } });
            else await tx.adminRecord.update({ where: { id: overlay.id }, data: {
              status: snap.recordStatus ?? snap.status, data: archiveJson(snap.recordData ?? {}),
            } });
          }
        } else {
          if (core) await tx.supportTicket.delete({ where: { id } });
          if (overlay) await tx.adminRecord.delete({ where: { id: overlay.id } });
        }
        await tx.adminRecord.delete({ where: { id: rec.id } });
      });
    } else await manageRecordDeletion(kind, id, action, snap, rec.id);
    try { await audit(actor, action === "restore" ? "admin_deletion_restored" : "admin_deletion_permanent", snap, reason.trim() || snap.reason); }
    catch (err) { console.error("Archive audit failed after mutation", { kind, id, error: err }); }
    return { ok: true, message: action === "restore" ? "مورد بازیابی شد." : "مورد برای همیشه حذف شد." };
  } catch (err) {
    return failure(err);
  }
}

async function manageRecordDeletion(kind: "comments" | "complaints" | "blog" | "categories", id: string, action: "restore" | "purge",
  snap: ArchiveSnapshot, archiveId: string) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.adminRecord.findUnique({ where: { entity_recordId: { entity: recordEntity(kind), recordId: id } } });
    if (current?.status !== "removed") throw new Error("ARCHIVE_CHANGED");
    if (action === "restore") {
      await tx.adminRecord.update({ where: { id: current.id }, data: {
        status: snap.recordStatus ?? snap.status, data: archiveJson(snap.recordData ?? {}),
      } });
    } else await tx.adminRecord.delete({ where: { id: current.id } });
    await tx.adminRecord.delete({ where: { id: archiveId } });
  });
}
