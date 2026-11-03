import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { findMediaReferences } from "@/lib/media/references";

export type PurgeBlocker = { code: string; label: string; count: number };
export type PurgeInspection = { status: "blocked" | "clear" | "unknown"; blockers: PurgeBlocker[]; message: string };
export type PurgeKind = "products" | "media" | "users" | "comments" | "replies" | "tickets"
  | "ticketMessages" | "complaints" | "needs" | "campaigns" | "blog" | "categories" | "referralLinks";

const productLabels: Record<string, string> = {
  campaigns: "همراهی‌های متصل", discussions: "گفت‌وگوهای محصول",
  promotionOrders: "سفارش‌های تبلیغاتی", reactions: "واکنش‌های کاربران",
  entityInteractions: "تعامل‌های ثبت‌شده", analyticsEvents: "رویدادهای تحلیلی",
  interactionEvents: "رویدادهای تعامل", analyticsDaily: "گزارش‌های روزانه",
  growthFeedbackForms: "فرم‌های بازخورد", performanceAlertRules: "قوانین هشدار عملکرد",
  specialOffers: "پیشنهادهای ویژه",
};

const userLabels: Record<string, string> = {
  products: "محصولات", needs: "نیازها", campaigns: "همراهی‌ها", payments: "پرداخت‌ها",
  campaignOrders: "سفارش‌های همراهی", campaignStopRequests: "درخواست‌های توقف همراهی",
  discussionReports: "گزارش‌های گفت‌وگو", discussions: "گفت‌وگوها", replies: "پاسخ‌ها",
  reactions: "واکنش‌ها", interactions: "تعامل‌ها", notifications: "اعلان‌ها",
  notificationPushSubscriptions: "اشتراک‌های اعلان", notificationDeliveries: "ارسال‌های اعلان",
  notificationEventsOwned: "رویدادهای اعلان", notificationEventsActed: "اقدام‌های اعلان",
  supportTickets: "تیکت‌های پشتیبانی", paymentGatewayAccess: "دسترسی‌های درگاه پرداخت",
  launchReminders: "یادآوری‌های رونمایی", contactMessages: "پیام‌های تماس",
  mediaUploadSessions: "نشست‌های آپلود رسانه", mediaQuotaLedgers: "سوابق سهمیه رسانه",
  mediaProcessingJobs: "پردازش‌های رسانه", mediaAssets: "فایل‌های رسانه",
  mediaMetricEvents: "رویدادهای رسانه", walletTransactions: "تراکنش‌های کیف پول",
  walletReservations: "رزروهای کیف پول", createdWorkspaces: "فضاهای کاری ایجادشده",
  workspaceMemberships: "عضویت‌های فضای کاری", workspaceInvitesSent: "دعوت‌های فضای کاری",
  collaborationInvitesSent: "دعوت‌های همکاری ارسال‌شده",
  collaborationInvitesReceived: "دعوت‌های همکاری دریافت‌شده",
  publicTeamMemberships: "عضویت‌های تیم عمومی", productsCreated: "محصولات ایجادشده در فضای کاری",
  needsCreated: "نیازهای ایجادشده در فضای کاری", campaignsCreated: "همراهی‌های ایجادشده در فضای کاری",
  promotionOrdersCreated: "سفارش‌های تبلیغاتی ساخته‌شده", analyticsEvents: "رویدادهای تحلیلی",
  productAnalyticsEvents: "رویدادهای تحلیل محصولات",
  productInteractionEvents: "رویدادهای تعامل محصولات",
  b2bPurchasesCreated: "خریدهای سازمانی", needDemandSignals: "سیگنال‌های تقاضا",
  followedWorkspaces: "پروفایل‌ها و فضاهای دنبال‌شده", passwordResetRequests: "درخواست‌های بازیابی رمز",
  passwordHistories: "سوابق رمز عبور", plusGiftGrants: "سوابق دسترسی پلاس",
  growthFeedbackFormsCreated: "فرم‌های بازخورد ایجادشده",
  growthFeedbackResponses: "پاسخ‌های فرم بازخورد",
  performanceAlertRulesCreated: "قوانین هشدار ایجادشده",
  productSpecialOffersCreated: "پیشنهادهای ویژه ساخته‌شده",
  referrals: "سوابق دعوت کاربران", mergedAccounts: "حساب‌های ادغام‌شده",
};

function one(code: string, label: string, count = 1): PurgeBlocker {
  return { code, label, count };
}
function addCounts(items: PurgeBlocker[], counts: object, names: Record<string, string>) {
  for (const [code, count] of Object.entries(counts)) {
    if (typeof count === "number" && count > 0) items.push(one(code, names[code] || code, count));
  }
}
function inspection(blockers: PurgeBlocker[]): PurgeInspection {
  return blockers.length ? {
    status: "blocked", blockers,
    message: "حذف دائمی به دلیل وابستگی‌های زیر مسدود است. موارد باید جداگانه بررسی و تعیین تکلیف شوند.",
  } : {
    status: "clear", blockers: [],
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
    if (product?.status !== ReviewStatus.removed) return inspection([one("status", "وضعیت محصول تغییر کرده است")]);
    const blockers: PurgeBlocker[] = [];
    addCounts(blockers, product._count, productLabels);
    return inspection(blockers);
  }

  if (kind === "users") {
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
    if (!user || user.status !== "removed") return inspection([one("status", "وضعیت کاربر تغییر کرده است")]);
    const blockers: PurgeBlocker[] = [];
    if (user.adminAccount) blockers.push(one("adminAccount", "حساب مدیریتی متصل"));
    if (user.creator) blockers.push(one("creator", "پروفایل سازنده متصل"));
    if (user.mergedInto) blockers.push(one("mergedInto", "ادغام حساب با حساب دیگر"));
    if (user.walletAccount && [
      user.walletAccount.cashBalance, user.walletAccount.bonusBalance,
      user.walletAccount.reservedCash, user.walletAccount.reservedBonus,
    ].some((amount) => amount !== 0)) blockers.push(one("walletBalance", "مانده یا مبلغ رزروشده کیف پول"));
    addCounts(blockers, user._count, userLabels);
    return inspection(blockers);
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
          settlement: { select: { id: true } },
          currentAmount: true, supporterCount: true,
          _count: { select: { updates: true, rewardTiers: true, stopRequests: true, roadmapItems: true, faqItems: true, mediaItems: true } },
        },
      }) : Promise.resolve(null),
    ]);
    const blockers: PurgeBlocker[] = [];
    addCounts(blockers, { discussions, payments, campaigns, orders, signals }, {
      discussions: "گفت‌وگوهای متصل", payments: "پرداخت‌های ثبت‌شده",
      campaigns: "همراهی‌های وابسته", orders: "سفارش‌های همراهی", signals: "سیگنال‌های تقاضا",
    });
    if (kind === "needs") {
      const need = await prisma.need.findUnique({ where: { id }, select: { collectedAmount: true } });
      if (need?.collectedAmount) blockers.push(one("collectedAmount", "مبلغ جمع‌آوری‌شده"));
    } else if (children) {
      if (children.settlement) blockers.push(one("settlement", "رکورد تسویه همراهی"));
      if (children.currentAmount || children.supporterCount) blockers.push(one("monetary", "سابقه مبلغ یا تعداد حامی"));
      addCounts(blockers, children._count, {
        updates: "به‌روزرسانی‌های همراهی", rewardTiers: "سطوح پاداش",
        stopRequests: "درخواست‌های توقف", roadmapItems: "مراحل نقشه راه",
        faqItems: "پرسش‌های متداول", mediaItems: "رسانه‌های همراهی",
      });
    }
    return inspection(blockers);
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
