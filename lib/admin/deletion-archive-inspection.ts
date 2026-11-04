import { prisma } from "@/lib/db/prisma";
import { isDisposableEmptyCampaignSettlement } from "@/lib/admin/campaign-empty-settlement";
import { findMediaReferences } from "@/lib/media/references";
import { planProductPurge, planUserPurge } from "@/lib/admin/deletion-archive-purge-plan";

export type PurgeBlocker = { code: string; label: string; count: number };
export type PurgeInspection = { status: "blocked" | "clear" | "unknown"; blockers: PurgeBlocker[]; automatic?: PurgeBlocker[]; message: string };
export type PurgeKind = "products" | "media" | "users" | "comments" | "replies" | "tickets"
  | "ticketMessages" | "complaints" | "needs" | "campaigns" | "blog" | "categories" | "referralLinks";

function one(code: string, label: string, count = 1): PurgeBlocker {
  return { code, label, count };
}
function addCounts(items: PurgeBlocker[], counts: object, names: Record<string, string>) {
  for (const [code, count] of Object.entries(counts)) {
    if (typeof count === "number" && count > 0) items.push(one(code, names[code] || code, count));
  }
}
function inspection(blockers: PurgeBlocker[], automatic: PurgeBlocker[] = []): PurgeInspection {
  return blockers.length ? {
    status: "blocked", blockers, automatic,
    message: "حذف دائمی به دلیل وابستگی‌های زیر مسدود است. موارد باید جداگانه بررسی و تعیین تکلیف شوند.",
  } : {
    status: "clear", blockers: [], automatic,
    message: "در بررسی اولیه وابستگی مسدودکننده‌ای پیدا نشد؛ سرور در زمان حذف مجدداً وضعیت و وابستگی‌ها را بررسی می‌کند.",
  };
}

export async function inspectArchivePurgeDependencies(kind: PurgeKind, id: string): Promise<PurgeInspection> {
  const archive = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: "deletionArchive", recordId: kind + ":" + id } },
    select: { status: true },
  });
  if (archive?.status !== "archived") return inspection([one("archive", "رکورد دیگر در وضعیت بایگانی نیست")]);

  if (kind === "products") {
    const plan = await planProductPurge(prisma, id);
    return inspection(plan.blockers, plan.automatic);
  }

  if (kind === "users") {
    const plan = await planUserPurge(prisma, id);
    return inspection(plan.blockers, plan.automatic);
  }

  if (kind === "media") {
    const media = await prisma.adminRecord.findUnique({
      where: { entity_recordId: { entity: "mediaAssets", recordId: id } },
      select: { status: true, data: true },
    });
    if (media?.status !== "removed") return inspection([one("status", "وضعیت رسانه تغییر کرده است")]);
    const data = media.data && typeof media.data === "object" && !Array.isArray(media.data)
      ? media.data as Record<string, unknown> : {};
    const url = typeof data.url === "string" ? data.url : typeof data.publicUrl === "string" ? data.publicUrl : "";
    const refs = url ? await findMediaReferences(url) : [];
    const blockers: PurgeBlocker[] = [];
    addCounts(blockers, refs.reduce<Record<string, number>>((counts, ref) => {
      counts[ref.entity] = (counts[ref.entity] ?? 0) + 1;
      return counts;
    }, {}), { product: "استفاده در محصولات", need: "استفاده در نیازها", campaign: "استفاده در همراهی‌ها", user: "استفاده در تصویر حساب کاربری" });
    return inspection(blockers);
  }

  if (kind === "comments") {
    const [replies, reports, archivedReplies] = await Promise.all([
      prisma.discussionReply.count({ where: { discussionId: id } }),
      prisma.discussionReport.count({ where: { discussionId: id } }),
      prisma.adminRecord.count({
        where: { entity: "deletionArchive", status: { in: ["preparing", "archived"] }, data: { path: ["reply", "discussionId"], equals: id } },
      }),
    ]);
    const blockers: PurgeBlocker[] = [];
    if (replies) blockers.push(one("replies", "پاسخ‌های گفت‌وگو", replies));
    if (reports) blockers.push(one("reports", "گزارش‌های گفت‌وگو", reports));
    if (archivedReplies) blockers.push(one("archivedReplies", "پاسخ‌های جداگانه در بایگانی", archivedReplies));
    return inspection(blockers);
  }

  if (kind === "needs" || kind === "campaigns") {
    const [discussions, payments, campaigns, orders, signals, children] = await Promise.all([
      prisma.discussion.count({ where: kind === "needs" ? { needId: id } : { campaignId: id } }),
      prisma.payment.count({ where: kind === "needs" ? { needId: id } : { campaignId: id } }),
      kind === "needs" ? prisma.campaign.count({ where: { needId: id } }) : Promise.resolve(0),
      kind === "campaigns" ? prisma.campaignOrder.count({ where: { campaignId: id } }) : Promise.resolve(0),
      kind === "needs" ? prisma.needDemandSignal.count({ where: { needId: id } }) : Promise.resolve(0),
      kind === "campaigns" ? prisma.campaign.findUnique({
        where: { id },
        select: {
          settlement: true,
          currentAmount: true, supporterCount: true,
          _count: { select: { updates: true, rewardTiers: true, stopRequests: true, roadmapItems: true, faqItems: true, mediaItems: true } },
        },
      }) : Promise.resolve(null),
    ]);
    const blockers: PurgeBlocker[] = [];
    const automatic: PurgeBlocker[] = [];
    addCounts(blockers, { discussions, payments, campaigns, orders, signals }, {
      discussions: "گفت‌وگوهای متصل", payments: "پرداخت‌های ثبت‌شده",
      campaigns: "همراهی‌های وابسته", orders: "سفارش‌های همراهی", signals: "سیگنال‌های تقاضا",
    });
    if (kind === "needs") {
      const need = await prisma.need.findUnique({ where: { id }, select: { collectedAmount: true } });
      if (need?.collectedAmount) blockers.push(one("collectedAmount", "مبلغ جمع‌آوری‌شده"));
    } else if (children) {
      if (children.settlement) {
        if (isDisposableEmptyCampaignSettlement(children.settlement)) automatic.push(one("emptySettlement", "رکورد تسویه صفر تومانی بدون هیچ عملیات مالی"));
        else blockers.push(one("settlement", "سابقه تسویه یا عملیات مالی همراهی"));
      }
      if (children.currentAmount || children.supporterCount) blockers.push(one("monetary", "سابقه مبلغ یا تعداد حامی"));
      addCounts(blockers, { stopRequests: children._count.stopRequests }, { stopRequests: "درخواست‌های توقف ثبت‌شده" });
      addCounts(automatic, {
        updates: children._count.updates, rewardTiers: children._count.rewardTiers,
        roadmapItems: children._count.roadmapItems, faqItems: children._count.faqItems,
        mediaItems: children._count.mediaItems,
      }, {
        updates: "به‌روزرسانی‌های همراهی", rewardTiers: "سطوح پاداش بدون سفارش",
        roadmapItems: "مراحل نقشه راه", faqItems: "پرسش‌های متداول", mediaItems: "رسانه‌های همراهی",
      });
    }
    return inspection(blockers, automatic);
  }

  if (kind === "tickets") {
    const [ticket, overlay, archivedMessages] = await Promise.all([
      prisma.supportTicket.findUnique({ where: { id }, select: { reply: true, _count: { select: { messages: true } } } }),
      prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "tickets", recordId: id } }, select: { data: true } }),
      prisma.adminRecord.count({
        where: { entity: "deletionArchive", status: { in: ["preparing", "archived"] }, data: { path: ["ticketMessage", "ticketId"], equals: id } },
      }),
    ]);
    const data = overlay?.data && typeof overlay.data === "object" && !Array.isArray(overlay.data)
      ? overlay.data as Record<string, unknown> : {};
    const messages = Array.isArray(data.messages) ? data.messages.filter((m) =>
      Boolean(m && typeof m === "object" && !Array.isArray(m) && (m as Record<string, unknown>).id !== id + "-init")
    ) : [];
    const blockers: PurgeBlocker[] = [];
    if (ticket?._count.messages) blockers.push(one("messages", "پیام‌های ثبت‌شده تیکت", ticket._count.messages));
    if (archivedMessages) blockers.push(one("archivedMessages", "پیام‌های تیکت در بایگانی", archivedMessages));
    if (messages.length) blockers.push(one("overlayMessages", "پیام‌های تکمیلی تیکت", messages.length));
    if ((ticket?.reply ?? "").trim()) blockers.push(one("reply", "پاسخ ذخیره‌شده تیکت"));
    if (typeof data.reply === "string" && data.reply.trim()) blockers.push(one("overlayReply", "پاسخ در اطلاعات تیکت"));
    return inspection(blockers);
  }

  if (kind === "referralLinks") {
    const [visits, signups] = await Promise.all([
      prisma.referralLinkVisit.count({ where: { code: id } }),
      prisma.referralLinkSignup.count({ where: { code: id } }),
    ]);
    const blockers: PurgeBlocker[] = [];
    if (visits) blockers.push(one("visits", "بازدیدهای لینک دعوت", visits));
    if (signups) blockers.push(one("signups", "ثبت‌نام‌های منتسب به لینک", signups));
    return inspection(blockers);
  }

  return {
    status: "unknown", blockers: [],
    message: "برای این نوع رکورد همه وابستگی‌ها پیشاپیش قابل شمارش نیستند. سرور هنگام حذف وضعیت و وابستگی‌ها را دوباره بررسی می‌کند.",
  };
}
