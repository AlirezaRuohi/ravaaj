import { Prisma, ReviewStatus, WorkspaceType } from "@prisma/client";

export type PurgeItem = { code: string; label: string; count: number };
export type PurgePlan = { blockers: PurgeItem[]; automatic: PurgeItem[] };
type Db = Pick<Prisma.TransactionClient,
  "product" | "user" | "workspace" | "workspaceMember" | "discussion" | "discussionReply" |
  "discussionReport" | "growthFeedbackResponse" | "adminRecord">;

const item = (code: string, label: string, count = 1): PurgeItem => ({ code, label, count });

function addIfPresent(target: PurgeItem[], code: string, label: string, count: number) {
  if (count > 0) target.push(item(code, label, count));
}

export async function planProductPurge(db: Db, id: string): Promise<PurgePlan> {
  const blockers: PurgeItem[] = [];
  const automatic: PurgeItem[] = [];
  const product = await db.product.findUnique({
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
  if (product?.status !== ReviewStatus.removed) {
    return { blockers: [item("status", "محصول دیگر در وضعیت حذف‌شده نیست")], automatic };
  }

  const discussionRows = product._count.discussions
    ? await db.discussion.findMany({ where: { productId: id }, select: { id: true } })
    : [];
  const ids = discussionRows.map((row) => row.id);
  const [reports, archivedComments, archivedReplies, replies, feedbackResponses] = await Promise.all([
    ids.length ? db.discussionReport.count({ where: { discussionId: { in: ids } } }) : Promise.resolve(0),
    ids.length ? db.adminRecord.count({
      where: { entity: "deletionArchive", status: { in: ["preparing", "archived"] },
        recordId: { in: ids.map((discussionId) => "comments:" + discussionId) } },
    }) : Promise.resolve(0),
    ids.length ? db.adminRecord.count({
      where: { entity: "deletionArchive", status: { in: ["preparing", "archived"] },
        OR: ids.map((discussionId) => ({ data: { path: ["reply", "discussionId"], equals: discussionId } })) },
    }) : Promise.resolve(0),
    ids.length ? db.discussionReply.count({ where: { discussionId: { in: ids } } }) : Promise.resolve(0),
    product._count.growthFeedbackForms
      ? db.growthFeedbackResponse.count({ where: { form: { is: { productId: id } } } })
      : Promise.resolve(0),
  ]);

  addIfPresent(blockers, "campaigns", "همراهی‌های متصل", product._count.campaigns);
  addIfPresent(blockers, "promotionOrders", "سفارش‌های تبلیغاتی (سابقه مالی)", product._count.promotionOrders);
  addIfPresent(blockers, "discussionReports", "گزارش‌های ثبت‌شده برای گفت‌وگو", reports);
  addIfPresent(blockers, "archivedComments", "گفت‌وگوهای دارای بایگانی مستقل", archivedComments);
  addIfPresent(blockers, "archivedReplies", "پاسخ‌های دارای بایگانی مستقل", archivedReplies);
  addIfPresent(blockers, "feedbackResponses", "پاسخ‌های کاربران به فرم بازخورد", feedbackResponses);

  for (const [code, label] of Object.entries({
    reactions: "واکنش‌ها و ذخیره‌های محصول",
    entityInteractions: "تعامل‌های محصول",
    analyticsEvents: "رویدادهای آمار محصول",
    interactionEvents: "تغییرات تعامل",
    analyticsDaily: "گزارش‌های روزانه",
    performanceAlertRules: "قوانین هشدار محصول",
    specialOffers: "پیشنهادهای ویژه محصول",
  })) {
    addIfPresent(automatic, code, label, product._count[code as keyof typeof product._count]);
  }
  if (!reports && !archivedComments && !archivedReplies) {
    addIfPresent(automatic, "discussions", "گفت‌وگوهای محصول", product._count.discussions);
    addIfPresent(automatic, "discussionReplies", "پاسخ‌های همان گفت‌وگوها", replies);
  }
  if (!feedbackResponses) addIfPresent(automatic, "growthFeedbackForms", "فرم‌های بازخورد بدون پاسخ", product._count.growthFeedbackForms);
  return { blockers, automatic };
}

const userNames: Record<string, string> = {
  products: "محصولات ثبت‌شده", needs: "نیازهای ثبت‌شده", campaigns: "همراهی‌های متصل",
  payments: "پرداخت‌ها", campaignOrders: "سفارش‌های همراهی",
  campaignStopRequests: "درخواست‌های توقف همراهی", discussionReports: "گزارش‌های گفت‌وگو",
  supportTickets: "تیکت‌های پشتیبانی", paymentGatewayAccess: "دسترسی‌های درگاه پرداخت",
  contactMessages: "پیام‌های تماس", mediaUploadSessions: "نشست‌های آپلود رسانه",
  mediaQuotaLedgers: "سوابق سهمیه رسانه", mediaProcessingJobs: "پردازش‌های رسانه",
  mediaAssets: "فایل‌های رسانه", walletTransactions: "تراکنش‌های کیف پول",
  walletReservations: "رزروهای کیف پول", workspaceInvitesSent: "دعوت‌های فضای کاری",
  collaborationInvitesSent: "دعوت‌های همکاری ارسال‌شده",
  collaborationInvitesReceived: "دعوت‌های همکاری دریافت‌شده",
  publicTeamMemberships: "عضویت‌های تیم عمومی", productsCreated: "محصولات ساخته‌شده",
  needsCreated: "نیازهای ساخته‌شده", campaignsCreated: "همراهی‌های ساخته‌شده",
  promotionOrdersCreated: "سفارش‌های تبلیغاتی", b2bPurchasesCreated: "خریدهای سازمانی",
  plusGiftGrants: "سوابق دسترسی پلاس", growthFeedbackFormsCreated: "فرم‌های بازخورد",
  performanceAlertRulesCreated: "قوانین هشدار", productSpecialOffersCreated: "پیشنهادهای ویژه",
  referrals: "سوابق دعوت کاربران", mergedAccounts: "حساب‌های ادغام‌شده",
};

const userAutoNames: Record<string, string> = {
  reactions: "واکنش‌های کاربر", interactions: "تعامل‌های کاربر",
  discussions: "ارجاع نویسنده گفت‌وگوها", replies: "ارجاع نویسنده پاسخ‌ها",
  notifications: "اعلان‌های شخصی", notificationPushSubscriptions: "اشتراک‌های پوش",
  notificationDeliveries: "تحویل اعلان‌های شخصی",
  notificationEventsOwned: "رویدادهای اعلان متعلق به حساب",
  notificationEventsActed: "ارجاع عامل رویدادهای اعلان",
  launchReminders: "یادآوری‌های شخصی", mediaMetricEvents: "ارجاع آمار رسانه",
  analyticsEvents: "ارجاع آمار عمومی", productAnalyticsEvents: "ارجاع آمار محصولات",
  productInteractionEvents: "تعامل‌های محصول",
  needDemandSignals: "سیگنال‌های تقاضای شخصی",
  followedWorkspaces: "فضاهای دنبال‌شده",
  passwordResetRequests: "درخواست‌های بازیابی رمز", passwordHistories: "سوابق رمز عبور",
  growthFeedbackResponses: "ارجاع پاسخ‌های بازخورد",
};

const workspaceNames: Record<string, string> = {
  invites: "دعوت‌های فضای کاری", collaborationInvites: "دعوت‌های همکاری",
  collaborationDeliveryAttempts: "تاریخچه ارسال دعوت همکاری",
  teamMembers: "اعضای تیم", products: "محصولات فضای کاری", needs: "نیازهای فضای کاری",
  campaigns: "همراهی‌های فضای کاری", payoutAccounts: "حساب‌های تسویه",
  subscriptions: "اشتراک‌ها", promotionOrders: "سفارش‌های تبلیغاتی",
  mediaAssets: "رسانه‌های فضای کاری", billedPayments: "پرداخت‌های فضای کاری",
  b2bPurchases: "خریدهای سازمانی", plusGiftGrants: "دسترسی‌های پلاس",
  growthFeedbackForms: "فرم‌های بازخورد", performanceAlertRules: "قوانین هشدار",
  productSpecialOffers: "پیشنهادهای ویژه", discussions: "گفت‌وگوهای فضای کاری",
};

export async function planUserPurge(db: Db, id: string): Promise<PurgePlan> {
  const blockers: PurgeItem[] = [];
  const automatic: PurgeItem[] = [];
  const user = await db.user.findUnique({
    where: { id },
    select: {
      status: true,
      adminAccount: { select: { id: true } },
      creator: { select: { workspaceId: true } },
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
  if (!user || user.status !== "removed") return { blockers: [item("status", "حساب دیگر در وضعیت حذف‌شده نیست")], automatic };
  if (user.adminAccount) blockers.push(item("adminAccount", "حساب مدیریتی متصل"));
  if (user.mergedInto) blockers.push(item("mergedInto", "حساب ادغام‌شده با کاربر دیگر"));
  if (user.walletAccount && [
    user.walletAccount.cashBalance, user.walletAccount.bonusBalance,
    user.walletAccount.reservedCash, user.walletAccount.reservedBonus,
  ].some((amount) => amount !== 0)) blockers.push(item("walletBalance", "موجودی یا مبلغ رزروشده کیف پول"));

  for (const [code, count] of Object.entries(user._count)) {
    if (!count || code === "createdWorkspaces" || code === "workspaceMemberships") continue;
    if (code in userAutoNames) automatic.push(item(code, userAutoNames[code], count));
    else blockers.push(item(code, userNames[code] || code, count));
  }

  const workspaces = await db.workspace.findMany({
    where: { createdByUserId: id },
    select: {
      id: true, type: true,
      billingProfile: { select: { id: true } },
      organization: { select: { id: true } },
      creatorProfile: { select: { userId: true } },
      _count: { select: {
        members: true, invites: true, collaborationInvites: true,
        collaborationDeliveryAttempts: true, teamMembers: true, products: true,
        needs: true, campaigns: true, payoutAccounts: true, subscriptions: true,
        promotionOrders: true, analyticsEvents: true, mediaAssets: true, billedPayments: true,
        b2bPurchases: true, followers: true, plusGiftGrants: true, growthFeedbackForms: true,
        performanceAlertRules: true, productSpecialOffers: true, slugAliases: true,
        discussions: true,
      } },
    },
  });
  const memberships = await db.workspaceMember.findMany({ where: { userId: id }, select: { workspaceId: true, role: true } });
  const safeIds: string[] = [];
  for (const workspace of workspaces) {
    if (workspace.type !== WorkspaceType.personal || workspace.id !== "ws_personal_" + id) {
      blockers.push(item("workspaceType", "فضای کاری غیرشخصی یا غیرسیستمی متعلق به حساب"));
      continue;
    }
    if (workspace.billingProfile || workspace.organization) {
      blockers.push(item("workspaceLegal", "اطلاعات صورتحساب یا سازمان متصل به فضای شخصی"));
    }
    if (workspace.creatorProfile?.userId && workspace.creatorProfile.userId !== id) {
      blockers.push(item("workspaceCreator", "پروفایل سازنده متعلق به شخص دیگر"));
    }
    for (const [code, count] of Object.entries(workspace._count)) {
      if (!count || ["members", "followers", "slugAliases", "analyticsEvents"].includes(code)) continue;
      blockers.push(item("workspace_" + code, workspaceNames[code] || code, count));
    }
    const ownerMemberships = memberships.filter((member) => member.workspaceId === workspace.id && member.role === "owner");
    if (workspace._count.members !== ownerMemberships.length ||
        memberships.some((member) => member.workspaceId === workspace.id && member.role !== "owner")) {
      blockers.push(item("workspaceOtherMembers", "عضو یا دسترسی متعلق به شخص دیگر در فضای کاری"));
    }
    if (workspace._count.followers) automatic.push(item("workspaceFollowers", "دنبال‌کنندگان فضای شخصی", workspace._count.followers));
    if (workspace._count.slugAliases) automatic.push(item("workspaceAliases", "نام‌های قبلی فضای شخصی", workspace._count.slugAliases));
    if (workspace._count.analyticsEvents) automatic.push(item("workspaceAnalytics", "ارجاع تحلیل‌های فضای شخصی", workspace._count.analyticsEvents));
    safeIds.push(workspace.id);
    automatic.push(item("createdWorkspaces", "فضای شخصی ساخته‌شده خودکار"));
    if (ownerMemberships.length) automatic.push(item("workspaceMemberships", "عضویت مالک در فضای شخصی", ownerMemberships.length));
  }
  const otherMemberships = memberships.filter((member) => !safeIds.includes(member.workspaceId));
  addIfPresent(blockers, "otherWorkspaces", "عضویت در فضای کاری شخص دیگر", otherMemberships.length);
  if (user.creator && user.creator.workspaceId && !safeIds.includes(user.creator.workspaceId)) {
    blockers.push(item("creator", "پروفایل سازنده متصل به فضای کاری دیگر"));
  } else if (user.creator) {
    automatic.push(item("creator", "پروفایل سازنده شخصی"));
  }
  return { blockers, automatic };
}
