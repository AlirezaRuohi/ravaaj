import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { createApprovalRequest } from "@/lib/admin/approval-service";
import { revokeUserSessions } from "@/lib/auth/session";
import { ENTITY_TO_SLUG, requiredPermissionsForSlug } from "@/lib/auth/admin-rbac";
import { dbCreateNotification } from "@/lib/data/notifications";
import { validatePhone } from "@/lib/auth/phone";
import {
  ravajTemplateDb,
  type EntityKind,
  type RavajTemplateDb,
} from "@/app/api/admin/_mock/ravaj-template-db";
import { getStatus, nextStatusFor, type AnyRecord } from "@/app/admin/_lib/admin-config";
import { FULFILLMENT_STATUSES } from "@/lib/campaign-finance";
import { dbApplyApprovedProductEdit } from "@/lib/data/products";
import { dbApplyApprovedNeedEdit } from "@/lib/data/needs";
import { dbApplyApprovedCampaignEdit } from "@/lib/data/campaigns";
import { markManagedMediaAttachedFromValue } from "@/lib/admin/media-management";

// Entities backed by real, normalized tables. Everything else in the template
// DB is persisted generically in `admin_records`.
const CORE_ENTITIES: EntityKind[] = ["users", "creators", "products", "needs", "campaigns", "payments", "settlements"];

const REVIEW_STATUS = new Set([
  "draft", "pending_review", "needs_edit", "approved", "published", "paused", "rejected", "removed",
]);
const PAYMENT_STATUS = new Set(["created", "pending_gateway", "success", "failed", "refunded"]);

function fa(date: Date) {
  return date.toLocaleString("fa-IR");
}
function maskPhone(phone: string | null | undefined) {
  return phone && phone.length >= 8 ? `${phone.slice(0, 4)}***${phone.slice(-4)}` : phone ?? "";
}

// ماژول‌های مالیِ ادمین را از پرداخت‌های واقعی می‌سازد (Ledger / Refund / تسویه / مغایرت)
type RawPayment = { id: string; orderCode: string; title: string; amount: number; status: string; mock: boolean; campaignId: string | null; userId: string | null; gatewayRef: string | null; metadata: unknown; createdAt: Date; updatedAt: Date };
function deriveFinancials(payments: RawPayment[], campaigns: { id: string; title: string }[]) {
  const ledgerEntries: AnyRecord[] = [];
  const refunds: AnyRecord[] = [];
  const reconciliationCases: AnyRecord[] = [];

  for (const p of payments) {
    const entryType = p.status === "refunded" ? "refund" : p.status === "success" ? "gross_payment" : "failed_attempt";
    ledgerEntries.push({
      id: `LED-${p.orderCode}`, title: `${entryType === "refund" ? "برگشت" : entryType === "gross_payment" ? "واریز" : "تلاش ناموفق"} · ${p.title}`,
      paymentId: p.id, campaignId: p.campaignId ?? "", entryType, amount: p.status === "refunded" ? -p.amount : p.amount,
      status: p.status === "failed" ? "void" : "posted", referenceCode: p.gatewayRef ?? p.orderCode, riskLevel: "low",
      createdAt: fa(p.createdAt), updatedAt: fa(p.updatedAt),
    });
    if (p.status === "refunded") {
      refunds.push({
        id: `REF-${p.orderCode}`, title: `Refund · ${p.title}`, status: "done", paymentId: p.id, userId: p.userId ?? "",
        campaignId: p.campaignId ?? "", amount: p.amount, refundType: "full", reasonCode: "admin_refund",
        method: "gateway_refund", riskLevel: "low", priority: "normal", createdAt: fa(p.createdAt), updatedAt: fa(p.updatedAt),
      });
    }
    if (p.status === "success" || p.status === "refunded") {
      reconciliationCases.push({
        id: `REC-${p.orderCode}`, title: `تطبیق ${p.title}`, status: "matched", paymentId: p.id, gatewayRef: p.gatewayRef ?? "",
        gatewayAmount: p.amount, internalAmount: p.amount, reconciliationStatus: "matched", riskLevel: "low",
        createdAt: fa(p.createdAt), updatedAt: fa(p.updatedAt),
      });
    }
  }

  // تسویه به ازای هر کمپین: مجموع پرداخت‌های موفق منهای برگشت‌ها
  const titleOf = new Map(campaigns.map((c) => [c.id, c.title]));
  const net = new Map<string, number>();
  for (const p of payments) {
    if (!p.campaignId) continue;
    if (p.status === "success") net.set(p.campaignId, (net.get(p.campaignId) ?? 0) + p.amount);
    if (p.status === "refunded") net.set(p.campaignId, (net.get(p.campaignId) ?? 0) - p.amount);
  }
  const settlements: AnyRecord[] = [...net.entries()].filter(([, amt]) => amt > 0).map(([campaignId, amount]) => ({
    id: `SET-${campaignId.slice(-6)}`, title: `تسویه ${titleOf.get(campaignId) ?? campaignId}`, status: "pending",
    campaignId, amount, contractStatus: "active", riskLevel: "low", priority: "normal", createdAt: fa(new Date()), updatedAt: fa(new Date()),
  }));

  return { ledgerEntries, refunds, settlements, reconciliationCases };
}

// ─── Read: hydrate a template-DB-shaped object from Postgres ──────────────────

async function loadCore() {
  const [users, creators, products, needs, campaigns, payments, supportTickets, discussions, campaignRewards, campaignOrders, campaignSettlements] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.creator.findMany({ include: { user: true }, orderBy: { createdAt: "desc" } }),
    prisma.product.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.need.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.payment.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.supportTicket.findMany({ include: { user: true, messages: { orderBy: { createdAt: "asc" } } }, orderBy: { updatedAt: "desc" }, take: 500 }),
    prisma.discussion.findMany({
      include: {
        user: { select: { name: true, phone: true } },
        product: { select: { title: true, slug: true } },
        need: { select: { title: true, slug: true } },
        campaign: { select: { title: true, slug: true } },
        replies: { select: { id: true } },
        reports: { select: { id: true, reason: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 1000,
    }),
    prisma.campaignReward.findMany({ orderBy: [{ campaignId: "asc" }, { sortOrder: "asc" }] }),
    prisma.campaignOrder.findMany({
      include: { reward: { select: { title: true } }, payment: { select: { orderCode: true, status: true } }, user: { select: { name: true, phone: true } } },
      orderBy: { createdAt: "desc" },
      take: 2000,
    }),
    prisma.campaignSettlement.findMany({
      include: { campaign: { select: { title: true } } },
      orderBy: { updatedAt: "desc" },
      take: 1000,
    }),
  ]);

  const financials = deriveFinancials(payments as unknown as RawPayment[], campaigns);

  return {
    users: users.map((u) => ({
      id: u.id,
      name: u.name ?? "بدون نام",
      title: u.name ?? u.phone ?? u.email ?? "بدون نام",
      username: u.username ?? "",
      displayName: u.name ?? u.username ?? u.phone ?? u.email ?? "کاربر رواج",
      status: u.status,
      role: u.role ?? "explorer",
      userRole: u.role ?? "explorer",
      userRoleLabel: userRoleLabel(u.role ?? "explorer"),
      phone: u.phone ?? "",
      maskedPhone: maskPhone(u.phone),
      email: u.email ?? "",
      city: u.city ?? "",
      bio: u.bio ?? "",
      avatarUrl: u.avatar ?? "",
      avatar: u.avatar ?? "",
      credit: u.credit,
      profileCompleted: u.profileCompleted,
      verified: u.profileCompleted,
      riskLevel: u.riskLevel,
      referralCode: u.referralCode ?? "",
      referredById: u.referredById ?? "",
      lastLoginAt: u.lastLoginAt ? fa(u.lastLoginAt) : "—",
      createdAt: fa(u.createdAt),
      updatedAt: fa(u.updatedAt),
    })),
    creators: creators.map((c) => ({
      id: c.id, name: c.brandName, brandName: c.brandName, title: c.brandName, status: c.status,
      trustLevel: c.trustLevel, verificationStatus: c.verification, riskLevel: c.riskLevel,
      ownerName: c.user?.name ?? "—", createdAt: fa(c.createdAt), updatedAt: fa(c.updatedAt),
    })),
    products: products.map((p) => ({
      id: p.id, title: p.title, status: p.status, riskLevel: p.riskLevel, creatorId: p.creatorId ?? "",
      ownerName: p.creatorName ?? "—", category: p.category ?? "—", slug: p.slug,
      priceType: p.priceLabel ?? "—", createdAt: fa(p.createdAt), updatedAt: fa(p.updatedAt),
    })),
    needs: needs.map((n) => ({
      id: n.id, title: n.title, status: n.status, riskLevel: n.riskLevel, authorUserId: n.authorUserId ?? "",
      category: n.category ?? "—", stage: n.stage ?? undefined, createdAt: fa(n.createdAt), updatedAt: fa(n.updatedAt),
    })),
    ideas: [] as AnyRecord[], // ideas are merged into needs
    campaigns: campaigns.map((c) => ({
      id: c.id, title: c.title, status: c.status, riskLevel: c.riskLevel, creatorId: c.creatorId ?? "",
      targetAmount: c.targetAmount ?? 0, currentAmount: c.currentAmount, supporterCount: c.supporterCount,
      feePercent: c.feePercent, paymentMode: c.paymentEnabled ? "inside_ravaj" : "—",
      createdAt: fa(c.createdAt), updatedAt: fa(c.updatedAt),
    })),
    payments: payments.map((p) => ({
      id: p.id, title: p.title, status: p.status, amount: p.amount, method: p.method, userId: p.userId ?? "",
      productId: p.productId ?? "", campaignId: p.campaignId ?? "", financialDocumentNumber: p.orderCode,
      gatewayRef: p.gatewayRef ?? "", reconciliationStatus: p.mock ? "demo_excluded" : p.status === "success" ? "matched" : "—", paymentMode: p.mock ? "demo" : "real", riskLevel: "low",
      createdAt: fa(p.createdAt), updatedAt: fa(p.updatedAt),
    })),
    comments: discussions.map((d) => {
      const entityType = d.campaignId ? "campaign" : d.productId ? "product" : d.needId ? "need" : "unknown";
      const entityId = d.campaignId ?? d.productId ?? d.needId ?? "";
      const entity = d.campaign ?? d.product ?? d.need;
      return {
        id: d.id,
        title: `${d.tag || "گفت‌وگو"} · ${entity?.title || entityId || "بدون مقصد"}`,
        status: d.moderationStatus,
        moderationStatus: d.moderationStatus,
        entityType,
        entityId,
        entitySlug: entity?.slug ?? "",
        entityTitle: entity?.title ?? "",
        authorUserId: d.userId ?? "",
        authorName: d.userName ?? d.user?.name ?? d.user?.phone ?? "کاربر رواج",
        body: d.question,
        originalBody: d.question,
        tag: d.tag ?? "",
        reportCount: d.reportCount,
        replyCount: d.replies.length,
        reports: d.reports,
        riskLevel: d.reportCount >= 3 ? "high" : d.reportCount > 0 ? "medium" : "low",
        coreDiscussion: true,
        deleted: Boolean(d.deletedAt),
        createdAt: fa(d.createdAt),
        updatedAt: fa(d.editedAt ?? d.createdAt),
      };
    }),
    campaignRewards: campaignRewards.map((r) => ({
      id: r.id,
      campaignId: r.campaignId,
      title: r.title,
      amount: r.amount,
      capacity: r.capacity ?? "نامحدود",
      claimed: r.reservedCount,
      deliveryStatus: r.active ? "active" : "inactive",
      kind: r.kind,
      createdAt: fa(r.createdAt),
      updatedAt: fa(r.updatedAt),
    })),
    supporters: campaignOrders.map((o) => ({
      id: o.id,
      campaignId: o.campaignId,
      userId: o.userId ?? "مهمان",
      userName: o.user?.name ?? o.user?.phone ?? o.recipientName ?? "همراه ناشناس",
      rewardId: o.rewardId ?? "",
      rewardTitle: o.reward?.title ?? "همراهی بدون هدیه",
      paymentId: o.paymentId,
      orderCode: o.payment.orderCode,
      paymentStatus: o.payment.status,
      amount: o.amount,
      deliveryStatus: o.fulfillmentStatus,
      recipientName: o.recipientName ?? "",
      recipientPhone: o.recipientPhone ?? "",
      shippingAddress: o.shippingAddress ?? "",
      trackingCode: o.trackingCode ?? "",
      carrier: o.carrier ?? "",
      ticketIds: [],
      realCampaignOrder: true,
      createdAt: fa(o.createdAt),
      updatedAt: fa(o.updatedAt),
    })),
    tickets: supportTickets.map((t) => {
      const dbMessages = t.messages.map((m) => ({ id: m.id, sender: m.sender, body: m.body, createdAt: fa(m.createdAt) }));
      return {
        id: t.id,
        title: t.subject,
        subject: t.subject,
        body: t.message,
        status: t.status,
        audienceType: "user",
        audienceId: t.userId ?? "",
        userId: t.userId ?? "",
        audienceName: t.user?.name ?? t.user?.phone ?? "کاربر ناشناس",
        ticketType: t.category ?? "support",
        category: t.category ?? "support",
        needsResponse: t.status !== "closed" && t.status !== "answered" && t.status !== "resolved",
        priority: "normal",
        riskLevel: "low",
        channels: ["dashboard"],
        reply: t.reply ?? "",
        messages: normalizeTicketMessages(
          t.id,
          [
            { id: `${t.id}-init`, sender: "user", body: t.message, createdAt: fa(t.createdAt), systemInitial: true },
            ...dbMessages,
          ],
          t.reply ?? "",
          t.updatedAt,
        ),
        createdAt: fa(t.createdAt),
        updatedAt: fa(t.updatedAt),
      };
    }),
    // ماژول‌های مالی از پرداخت‌های واقعی مشتق می‌شوند (جایگزین داده‌ی نمونه)
    ...financials,
    settlements: campaignSettlements.map((settlement) => ({
      id: settlement.id,
      title: `تسویه ${settlement.campaign.title}`,
      status: settlement.status,
      campaignId: settlement.campaignId,
      grossAmount: settlement.grossAmount,
      feeAmount: settlement.feeAmount,
      netAmount: settlement.netAmount,
      amount: settlement.netAmount,
      refundedAmount: settlement.refundedAmount,
      eligibleAt: settlement.eligibleAt ? fa(settlement.eligibleAt) : "—",
      processedAt: settlement.processedAt ? fa(settlement.processedAt) : "—",
      settledAt: settlement.settledAt ? fa(settlement.settledAt) : "—",
      riskLevel: settlement.status === "rejected" ? "high" : "low",
      priority: ["eligible", "processing"].includes(settlement.status) ? "important" : "normal",
      createdAt: fa(settlement.createdAt),
      updatedAt: fa(settlement.updatedAt),
    })),
  };
}

async function loadAdminRecords(): Promise<Record<string, AnyRecord[]>> {
  const rows = await prisma.adminRecord.findMany();
  const grouped: Record<string, AnyRecord[]> = {};
  for (const r of rows) {
    (grouped[r.entity] ??= []).push(r.data as AnyRecord);
  }
  return grouped;
}

async function loadAuditLogs(): Promise<AnyRecord[]> {
  const audits = await prisma.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return audits.map((a) => ({
    id: a.id, actorAdminId: a.actorEmail ?? a.actorAdminId ?? "system", actionType: a.actionType,
    targetType: a.targetEntity, targetId: a.targetId, beforeValue: JSON.stringify(a.beforeValue ?? {}),
    afterValue: JSON.stringify(a.afterValue ?? {}), reason: a.reason ?? "", ipAddress: a.ipAddress ?? "—",
    userAgent: a.userAgent ?? "—", createdAt: a.createdAt.toISOString(),
    hash: a.hash ?? undefined, previousHash: a.previousHash ?? undefined,
  }));
}

export async function loadDb(): Promise<RavajTemplateDb> {
  const [core, adminRecords, auditLogs] = await Promise.all([loadCore(), loadAdminRecords(), loadAuditLogs()]);

  const db = {} as Record<string, AnyRecord[]>;
  for (const key of Object.keys(ravajTemplateDb)) db[key] = [];
  Object.assign(db, adminRecords);
  Object.assign(db, core);

  // تیکت‌ها دو منبع دارند: تیکت واقعی کاربران (`support_tickets`) و overlay/تیکت‌های
  // مدیریتی در AdminRecord. این merge باعث می‌شود پاسخ، اولویت، ارجاع و یادداشت‌های
  // ادمین روی تیکت واقعی هم دیده شود و تیکت admin-only هم از بین نرود.
  if ((core as AnyRecord).tickets || adminRecords.tickets) {
    const mergedTickets = new Map<string, AnyRecord>();
    for (const ticket of ((core as AnyRecord).tickets ?? []) as AnyRecord[]) mergedTickets.set(String(ticket.id), { ...ticket, realTicket: true });
    for (const ticket of (adminRecords.tickets ?? []) as AnyRecord[]) {
      const id = String(ticket.id ?? ticket.recordId ?? "");
      if (!id) continue;
      const coreTicket: AnyRecord = mergedTickets.get(id) ?? {};
      const adminTicket: AnyRecord = ticket;
      const merged: AnyRecord = { ...coreTicket, ...adminTicket, id };
      merged.messages = normalizeTicketMessages(
        id,
        [
          ...((Array.isArray(coreTicket.messages) ? coreTicket.messages : []) as AnyRecord[]),
          ...((Array.isArray(adminTicket.messages) ? adminTicket.messages : []) as AnyRecord[]),
        ],
        cleanStr(merged.reply || coreTicket.reply || adminTicket.reply),
        merged.updatedAt,
      );
      mergedTickets.set(id, merged);
    }
    db.tickets = Array.from(mergedTickets.values()).sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
  }


  // گفت‌وگوهای واقعی محصول/نیاز/همراهی منبع اصلی بخش کامنت ادمین هستند.
  // رکوردهای admin-only نیز برای پیام‌هایی که ادمین مستقیماً ساخته نگه داشته می‌شوند.
  const mergedComments = new Map<string, AnyRecord>();
  for (const comment of (((core as AnyRecord).comments ?? []) as AnyRecord[])) {
    const id = String(comment.id ?? "");
    if (id) mergedComments.set(id, { ...comment, coreDiscussion: true });
  }
  for (const comment of (adminRecords.comments ?? [])) {
    const id = String(comment.id ?? comment.recordId ?? "");
    if (!id) continue;
    mergedComments.set(id, { ...(mergedComments.get(id) ?? {}), ...comment, id });
  }
  db.comments = Array.from(mergedComments.values()).sort((a, b) => String(b.updatedAt ?? b.createdAt ?? "").localeCompare(String(a.updatedAt ?? a.createdAt ?? "")));

  // Admin-only user profile overlay: the user page has fields that may not exist
  // in the core public user table yet (email, internal note, restrictions, verification).
  // Keep those values functional and auditable without forcing a generic form on users.
  const userProfiles = adminRecords.userAdminProfiles ?? [];
  const userMap = new Map<string, AnyRecord>();
  for (const user of db.users ?? []) userMap.set(String(user.id), { ...user });
  for (const profile of userProfiles) {
    const id = String(profile.id ?? profile.userId ?? profile.recordId ?? "");
    if (!id) continue;
    const current = userMap.get(id);
    userMap.set(id, {
      ...(current ?? { id, createdAt: profile.createdAt, title: profile.name ?? id, adminOnly: true }),
      ...profile,
      id,
      title: profile.title ?? profile.name ?? current?.title ?? current?.name ?? id,
      name: profile.name ?? current?.name ?? profile.title ?? id,
      maskedPhone: profile.maskedPhone ?? current?.maskedPhone ?? maskPhone(String(profile.phone ?? current?.phone ?? "")),
      stats: { ...(current?.stats ?? {}), ...(profile.stats ?? {}) },
    });
  }
  db.users = Array.from(userMap.values());
  db.auditLogs = auditLogs;
  return db as unknown as RavajTemplateDb;
}



export type AdminRecordMutationContext = {
  actorEmail?: string;
  actorAdminId?: string;
  ipAddress?: string;
  userAgent?: string;
};
type MutationResult =
  | { ok: true; status?: number; message: string; data?: AnyRecord }
  | { ok: false; status: number; error: string };

function cleanStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
function toSafeNumber(value: unknown, fallback = 0): number {
  const normalized = String(value ?? "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[^\d-]/g, "");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : fallback;
}
function normalizeCommentStatus(value: unknown): string {
  const status = cleanStr(value) || "published";
  return ["published", "pending_review", "flagged", "hidden", "removed", "rejected"].includes(status) ? status : "pending_review";
}
function normalizeRiskLevel(value: unknown): string {
  const risk = cleanStr(value) || "low";
  return ["low", "medium", "high", "critical"].includes(risk) ? risk : "low";
}
function normalizeEntityType(value: unknown): string {
  const type = cleanStr(value) || "product";
  return ["product", "campaign", "need", "idea", "user", "creator"].includes(type) ? type : "product";
}
function stripUndefined(record: AnyRecord): AnyRecord {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

export async function writeAdminRecordAudit(
  ctx: AdminRecordMutationContext,
  audit: { actionType: string; targetEntity: string; targetId: string; before?: unknown; after?: unknown; reason?: string | null },
) {
  return writeAdminAudit(ctx, audit);
}


async function resolveCoreDiscussionTarget(entityTypeValue: unknown, entityIdValue: unknown) {
  const entityType = normalizeEntityType(entityTypeValue);
  const entityId = cleanStr(entityIdValue);
  if (!entityId || !["product", "campaign", "need"].includes(entityType)) return null;
  if (entityType === "product") {
    const row = await prisma.product.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
    return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { productId: row.id } } : null;
  }
  if (entityType === "campaign") {
    const row = await prisma.campaign.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
    return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { campaignId: row.id } } : null;
  }
  const row = await prisma.need.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
  return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { needId: row.id } } : null;
}

function coreDiscussionAdminRow(d: {
  id: string;
  userId: string | null;
  userName: string | null;
  userRole: string | null;
  question: string;
  tag: string | null;
  moderationStatus: string;
  reportCount: number;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
}, target?: { entityType: string; entityId: string; entityTitle: string; entitySlug: string } | null): AnyRecord {
  return {
    id: d.id,
    title: `${d.tag || "گفت‌وگو"} · ${target?.entityTitle || target?.entityId || "بدون مقصد"}`,
    status: d.moderationStatus,
    moderationStatus: d.moderationStatus,
    entityType: target?.entityType ?? "",
    entityId: target?.entityId ?? "",
    entityTitle: target?.entityTitle ?? "",
    entitySlug: target?.entitySlug ?? "",
    authorUserId: d.userId ?? "ADMIN",
    authorName: d.userName ?? "ادمین رواج",
    body: d.question,
    originalBody: d.question,
    tag: d.tag ?? "",
    reportCount: d.reportCount,
    coreDiscussion: true,
    deleted: Boolean(d.deletedAt),
    createdAt: fa(d.createdAt),
    updatedAt: fa(d.editedAt ?? d.createdAt),
  };
}

export async function createAdminComment(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const commentBody = cleanStr(body.body);
  if (!commentBody) return { ok: false, status: 400, error: "متن کامنت الزامی است." };

  const entityId = cleanStr(body.entityId);
  if (!entityId) return { ok: false, status: 400, error: "شناسه موجودیت مقصد الزامی است." };

  const coreTarget = await resolveCoreDiscussionTarget(body.entityType, entityId);
  if (["product", "campaign", "need"].includes(normalizeEntityType(body.entityType)) && !coreTarget) {
    return { ok: false, status: 404, error: "محصول، نیاز یا همراهی مقصد پیدا نشد." };
  }
  if (coreTarget) {
    const authorId = cleanStr(body.authorUserId ?? body.userId);
    const author = authorId && authorId !== "ADMIN" ? await prisma.user.findUnique({ where: { id: authorId }, select: { id: true, name: true } }) : null;
    const status = normalizeCommentStatus(body.status ?? body.moderationStatus);
    const created = await prisma.discussion.create({
      data: {
        ...coreTarget.relation,
        userId: author?.id ?? null,
        userName: author?.name ?? (cleanStr(body.authorName) || "ادمین رواج"),
        userRole: "ادمین",
        question: commentBody,
        tag: cleanStr(body.tag) || "اطلاع‌رسانی",
        moderationStatus: status,
        reportCount: Math.max(0, toSafeNumber(body.reportCount, 0)),
        deletedAt: status === "removed" ? new Date() : null,
      },
    });
    const data = coreDiscussionAdminRow(created, coreTarget);
    await writeAdminRecordAudit(ctx, { actionType: "comment_create", targetEntity: "comments", targetId: created.id, after: data, reason: cleanStr(body.adminNote) || "ثبت گفت‌وگو توسط ادمین" });
    return { ok: true, status: 201, message: "گفت‌وگو با موفقیت ثبت شد.", data };
  }

  const now = fa(new Date());
  const recordId = cleanStr(body.id) || `CMT-${Date.now().toString(36).toUpperCase()}`;
  const status = normalizeCommentStatus(body.status ?? body.moderationStatus);
  const riskLevel = normalizeRiskLevel(body.riskLevel);
  const data: AnyRecord = {
    id: recordId,
    title: cleanStr(body.title) || `کامنت ادمین برای ${entityId}`,
    status,
    entityType: normalizeEntityType(body.entityType),
    entityId,
    authorUserId: cleanStr(body.authorUserId) || cleanStr(body.userId) || "ADMIN",
    body: commentBody,
    originalBody: cleanStr(body.originalBody) || commentBody,
    reportCount: Math.max(0, toSafeNumber(body.reportCount, 0)),
    moderationStatus: status,
    riskLevel,
    adminCreated: true,
    adminNote: cleanStr(body.adminNote) || undefined,
    createdAt: now,
    updatedAt: now,
  };

  const existing = await prisma.adminRecord.findFirst({ where: { entity: "comments", recordId: { equals: recordId, mode: "insensitive" } } });
  if (existing) return { ok: false, status: 409, error: "کامنتی با این شناسه قبلاً وجود دارد." };

  const cleanData = stripUndefined(data);
  await prisma.adminRecord.create({ data: { entity: "comments", recordId, data: cleanData, status, riskLevel } });
  await writeAdminRecordAudit(ctx, {
    actionType: "comment_create",
    targetEntity: "comments",
    targetId: recordId,
    after: cleanData,
    reason: cleanStr(body.adminNote) || "ثبت کامنت توسط ادمین",
  });

  return { ok: true, status: 201, message: "کامنت با موفقیت ثبت شد.", data };
}

export async function updateAdminCampaignOrder(
  id: string,
  body: Record<string, unknown>,
  ctx: AdminRecordMutationContext,
): Promise<MutationResult> {
  const orderId = cleanStr(id);
  if (!orderId) return { ok: false, status: 400, error: "شناسه سفارش معتبر نیست." };

  const order = await prisma.campaignOrder.findUnique({
    where: { id: orderId },
    include: {
      campaign: { select: { id: true, title: true, slug: true } },
      reward: { select: { id: true, title: true, requiresShipping: true } },
      payment: { select: { id: true, orderCode: true, status: true } },
      user: { select: { id: true, name: true, phone: true } },
    },
  });
  if (!order) return { ok: false, status: 404, error: "سفارش همراهی پیدا نشد." };

  const requestedStatus = body.fulfillmentStatus ?? body.deliveryStatus ?? body.status;
  const fulfillmentStatus = requestedStatus === undefined
    ? order.fulfillmentStatus
    : cleanStr(requestedStatus);
  if (!(FULFILLMENT_STATUSES as readonly string[]).includes(fulfillmentStatus)) {
    return { ok: false, status: 400, error: "وضعیت تحویل معتبر نیست." };
  }

  const completed = ["delivered", "digital_delivered", "service_completed"].includes(fulfillmentStatus);
  const before: AnyRecord = {
    id: order.id,
    campaignId: order.campaignId,
    fulfillmentStatus: order.fulfillmentStatus,
    trackingCode: order.trackingCode ?? "",
    carrier: order.carrier ?? "",
    fulfillmentNote: order.fulfillmentNote ?? "",
    fulfilledAt: order.fulfilledAt?.toISOString() ?? null,
  };

  const trackingCode = body.trackingCode !== undefined ? cleanStr(body.trackingCode) : (order.trackingCode ?? "");
  const requiresShipping = order.rewardRequiresShipping || Boolean(order.reward?.requiresShipping);
  if (fulfillmentStatus === "shipped" && requiresShipping && !trackingCode) {
    return { ok: false, status: 400, error: "برای هدیه فیزیکی کد رهگیری لازم است." };
  }
  const releasedStatuses = ["canceled", "returned"];
  const wasReleased = releasedStatuses.includes(order.fulfillmentStatus);
  const becomesReleased = releasedStatuses.includes(fulfillmentStatus);
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.campaignOrder.update({
      where: { id: order.id },
      data: {
        fulfillmentStatus,
        trackingCode: trackingCode || null,
        carrier: body.carrier !== undefined ? cleanStr(body.carrier) || null : order.carrier,
        fulfillmentNote: body.fulfillmentNote !== undefined || body.note !== undefined
          ? cleanStr(body.fulfillmentNote ?? body.note) || null
          : order.fulfillmentNote,
        fulfilledAt: completed ? (order.fulfilledAt ?? new Date()) : null,
      },
      include: {
        campaign: { select: { id: true, title: true, slug: true } },
        reward: { select: { id: true, title: true, requiresShipping: true } },
        payment: { select: { id: true, orderCode: true, status: true } },
        user: { select: { id: true, name: true, phone: true } },
      },
    });
    if (order.rewardId && wasReleased !== becomesReleased) {
      if (becomesReleased) {
        await tx.campaignReward.updateMany({ where: { id: order.rewardId, reservedCount: { gt: 0 } }, data: { reservedCount: { decrement: 1 } } });
      } else {
        await tx.campaignReward.update({ where: { id: order.rewardId }, data: { reservedCount: { increment: 1 } } });
      }
    }
    return saved;
  });

  const data: AnyRecord = {
    id: updated.id,
    campaignId: updated.campaignId,
    campaignTitle: updated.campaign.title,
    campaignSlug: updated.campaign.slug,
    userId: updated.userId ?? "مهمان",
    userName: updated.user?.name ?? updated.user?.phone ?? updated.recipientName ?? "همراه ناشناس",
    rewardId: updated.rewardId ?? "",
    rewardTitle: updated.rewardTitle ?? updated.reward?.title ?? "همراهی بدون هدیه",
    paymentId: updated.paymentId,
    orderCode: updated.payment.orderCode,
    paymentStatus: updated.payment.status,
    amount: updated.amount,
    deliveryStatus: updated.fulfillmentStatus,
    fulfillmentStatus: updated.fulfillmentStatus,
    recipientName: updated.recipientName ?? "",
    recipientPhone: updated.recipientPhone ?? "",
    shippingAddress: updated.shippingAddress ?? "",
    postalCode: updated.postalCode ?? "",
    trackingCode: updated.trackingCode ?? "",
    carrier: updated.carrier ?? "",
    fulfillmentNote: updated.fulfillmentNote ?? "",
    fulfilledAt: updated.fulfilledAt ? fa(updated.fulfilledAt) : "",
    realCampaignOrder: true,
    createdAt: fa(updated.createdAt),
    updatedAt: fa(updated.updatedAt),
  };

  await writeAdminRecordAudit(ctx, {
    actionType: "campaign_order_fulfillment_update",
    targetEntity: "campaign_orders",
    targetId: updated.id,
    before,
    after: data,
    reason: cleanStr(body.reason) || cleanStr(body.adminNote) || "به‌روزرسانی وضعیت تحویل سفارش همراهی",
  });

  if (updated.userId && order.fulfillmentStatus !== updated.fulfillmentStatus) {
    await dbCreateNotification({
      userId: updated.userId,
      type: "campaign_order_status",
      title: "وضعیت سفارش همراهی تغییر کرد",
      body: `${updated.rewardTitle ?? updated.reward?.title ?? "سفارش همراهی"} · ${updated.fulfillmentStatus}`,
      entityType: "campaign",
      entitySlug: updated.campaign.slug,
      targetHref: `/hamrahi/${encodeURIComponent(updated.campaign.slug)}`,
      dedupeKey: `campaign-order:${updated.id}:${updated.fulfillmentStatus}`,
    });
  }

  return { ok: true, message: "وضعیت سفارش همراهی ذخیره شد.", data };
}

export async function updateAdminComment(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کامنت معتبر نیست." };

  const core = await prisma.discussion.findUnique({
    where: { id: recordId },
    include: {
      product: { select: { id: true, title: true, slug: true } },
      campaign: { select: { id: true, title: true, slug: true } },
      need: { select: { id: true, title: true, slug: true } },
    },
  });
  if (core) {
    const status = body.status !== undefined || body.moderationStatus !== undefined ? normalizeCommentStatus(body.status ?? body.moderationStatus) : core.moderationStatus;
    const question = body.body !== undefined ? cleanStr(body.body) : core.question;
    if (!question) return { ok: false, status: 400, error: "متن کامنت نمی‌تواند خالی باشد." };
    const beforeTarget = core.campaign ? { entityType: "campaign", entityId: core.campaign.id, entityTitle: core.campaign.title, entitySlug: core.campaign.slug } : core.product ? { entityType: "product", entityId: core.product.id, entityTitle: core.product.title, entitySlug: core.product.slug } : core.need ? { entityType: "need", entityId: core.need.id, entityTitle: core.need.title, entitySlug: core.need.slug } : null;
    const before = coreDiscussionAdminRow(core, beforeTarget);
    const updated = await prisma.discussion.update({
      where: { id: core.id },
      data: {
        question,
        tag: body.tag !== undefined ? cleanStr(body.tag) || null : core.tag,
        moderationStatus: status,
        reportCount: body.reportCount !== undefined ? Math.max(0, toSafeNumber(body.reportCount, core.reportCount)) : core.reportCount,
        editedAt: question !== core.question ? new Date() : core.editedAt,
        deletedAt: status === "removed" ? (core.deletedAt ?? new Date()) : null,
      },
    });
    const data = coreDiscussionAdminRow(updated, beforeTarget);
    await writeAdminRecordAudit(ctx, { actionType: "comment_update", targetEntity: "comments", targetId: recordId, before, after: data, reason: cleanStr(body.adminNote) || cleanStr(body.reason) || "مدیریت گفت‌وگو توسط ادمین" });
    return { ok: true, message: "گفت‌وگو با موفقیت ویرایش شد.", data };
  }

  const rec = await prisma.adminRecord.findFirst({ where: { entity: "comments", recordId: { equals: recordId, mode: "insensitive" } } });
  if (!rec) return { ok: false, status: 404, error: "کامنت پیدا نشد." };

  const before = rec.data as AnyRecord;
  const next: AnyRecord = { ...before };

  if (body.title !== undefined) next.title = cleanStr(body.title) || next.title;
  if (body.entityType !== undefined) next.entityType = normalizeEntityType(body.entityType);
  if (body.entityId !== undefined) {
    const entityId = cleanStr(body.entityId);
    if (!entityId) return { ok: false, status: 400, error: "شناسه موجودیت مقصد الزامی است." };
    next.entityId = entityId;
  }
  if (body.authorUserId !== undefined || body.userId !== undefined) next.authorUserId = cleanStr(body.authorUserId ?? body.userId) || "ADMIN";
  if (body.body !== undefined) {
    const commentBody = cleanStr(body.body);
    if (!commentBody) return { ok: false, status: 400, error: "متن کامنت نمی‌تواند خالی باشد." };
    if (!next.originalBody) next.originalBody = before.body ?? commentBody;
    next.body = commentBody;
    next.adminEdited = true;
    next.adminEditedAt = fa(new Date());
    next.adminEditReason = cleanStr(body.adminNote) || cleanStr(body.reason) || undefined;
  }
  if (body.status !== undefined || body.moderationStatus !== undefined) {
    const status = normalizeCommentStatus(body.status ?? body.moderationStatus);
    next.status = status;
    next.moderationStatus = status;
  }
  if (body.riskLevel !== undefined) next.riskLevel = normalizeRiskLevel(body.riskLevel);
  if (body.reportCount !== undefined) next.reportCount = Math.max(0, toSafeNumber(body.reportCount, 0));
  if (body.adminNote !== undefined) next.adminNote = cleanStr(body.adminNote) || undefined;
  next.updatedAt = fa(new Date());

  const status = String(next.status ?? "published");
  const riskLevel = normalizeRiskLevel(next.riskLevel);
  const cleanNext = stripUndefined(next);
  await prisma.adminRecord.update({ where: { id: rec.id }, data: { data: cleanNext, status, riskLevel } });
  await writeAdminRecordAudit(ctx, {
    actionType: "comment_update",
    targetEntity: "comments",
    targetId: recordId,
    before,
    after: cleanNext,
    reason: cleanStr(body.adminNote) || cleanStr(body.reason) || "ویرایش کامنت توسط ادمین",
  });

  return { ok: true, message: "کامنت با موفقیت ویرایش شد.", data: cleanNext };
}

export async function deleteAdminComment(id: string, ctx: AdminRecordMutationContext, reason?: string): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کامنت معتبر نیست." };
  const core = await prisma.discussion.findUnique({
    where: { id: recordId },
    include: {
      product: { select: { id: true, title: true, slug: true } },
      campaign: { select: { id: true, title: true, slug: true } },
      need: { select: { id: true, title: true, slug: true } },
    },
  });
  if (core) {
    const target = core.campaign ? { entityType: "campaign", entityId: core.campaign.id, entityTitle: core.campaign.title, entitySlug: core.campaign.slug } : core.product ? { entityType: "product", entityId: core.product.id, entityTitle: core.product.title, entitySlug: core.product.slug } : core.need ? { entityType: "need", entityId: core.need.id, entityTitle: core.need.title, entitySlug: core.need.slug } : null;
    const before = coreDiscussionAdminRow(core, target);
    await prisma.discussion.update({ where: { id: core.id }, data: { moderationStatus: "removed", deletedAt: new Date(), editedAt: new Date() } });
    await writeAdminRecordAudit(ctx, { actionType: "comment_remove", targetEntity: "comments", targetId: recordId, before, after: { ...before, status: "removed", moderationStatus: "removed", deleted: true }, reason: cleanStr(reason) || "حذف گفت‌وگو توسط ادمین" });
    return { ok: true, message: "گفت‌وگو از نمایش عمومی حذف شد.", data: { id: recordId, deleted: true } };
  }

  const rec = await prisma.adminRecord.findFirst({ where: { entity: "comments", recordId: { equals: recordId, mode: "insensitive" } } });
  if (!rec) return { ok: false, status: 404, error: "کامنت پیدا نشد." };

  const before = rec.data as AnyRecord;
  const after = { ...before, status: "removed", moderationStatus: "removed", deletedAt: new Date().toISOString() };
  await prisma.adminRecord.update({ where: { id: rec.id }, data: { status: "removed", data: after } });
  await writeAdminRecordAudit(ctx, {
    actionType: "comment_delete",
    targetEntity: "comments",
    targetId: recordId,
    before,
    after,
    reason: cleanStr(reason) || "حذف کامنت توسط ادمین",
  });

  return { ok: true, message: "کامنت از نمایش عمومی حذف شد.", data: { id: recordId, deleted: true } };
}

function normalizeUserStatus(value: unknown): string {
  const status = cleanStr(value) || "active";
  return ["active", "needs_review", "limited", "suspended", "banned", "removed"].includes(status) ? status : "needs_review";
}

type CoreUserRole = "explorer" | "maker" | "both";
const CORE_USER_ROLES = new Set<CoreUserRole>(["explorer", "maker", "both"]);

function normalizeCoreUserRole(value: unknown, fallback: CoreUserRole = "explorer"): CoreUserRole {
  const raw = cleanStr(value);
  const normalized = raw.toLowerCase();
  const map: Record<string, CoreUserRole> = {
    explorer: "explorer",
    user: "explorer",
    normal: "explorer",
    customer: "explorer",
    supporter: "explorer",
    need_maker: "explorer",
    "کاربر": "explorer",
    "کاربر عادی": "explorer",
    "همراه": "explorer",
    "همراه کمپین": "explorer",
    "نیازساز": "explorer",
    maker: "maker",
    creator: "maker",
    seller: "maker",
    "سازنده": "maker",
    "فروشنده": "maker",
    both: "both",
    hybrid: "both",
    "هر دو": "both",
    "سازنده و همراه": "both",
    "سازنده + همراه": "both",
  };
  const role = map[raw] ?? map[normalized];
  return CORE_USER_ROLES.has(role as CoreUserRole) ? role : fallback;
}

function userRoleLabel(value: unknown): string {
  const role = normalizeCoreUserRole(value);
  if (role === "maker") return "سازنده";
  if (role === "both") return "سازنده و همراه";
  return "کاربر/همراه";
}

function normalizeRestrictions(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean);
  return cleanStr(value).split(",").map(cleanStr).filter(Boolean);
}
function normalizeBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return ["true", "1", "yes", "on", "بله", "تایید", "تأیید"].includes(cleanStr(value).toLowerCase());
}
function normalizeListValue(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean);
  return cleanStr(value).split(/[،,\n]/).map(cleanStr).filter(Boolean);
}
function normalizeOptionalString(value: unknown): string | undefined {
  const next = cleanStr(value);
  return next ? next : undefined;
}
function normalizeEmail(value: unknown): string | null {
  const email = cleanStr(value).toLowerCase();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ایمیل معتبر نیست.");
  return email;
}
function normalizeAdminPhone(value: unknown): string {
  const result = validatePhone(cleanStr(value));
  if (!result.ok) throw new Error(result.message);
  return result.phone;
}
function prismaKnownError(error: unknown): Prisma.PrismaClientKnownRequestError | null {
  return error instanceof Prisma.PrismaClientKnownRequestError ? error : null;
}
function isUniqueConflict(error: unknown) {
  return prismaKnownError(error)?.code === "P2002";
}
function uniqueConflictMessage(error: unknown) {
  const known = prismaKnownError(error);
  if (known?.code !== "P2002") return "عملیات کاربر ناموفق بود.";
  const fields = Array.isArray(known.meta?.target) ? known.meta?.target.map(String).join("، ") : String(known.meta?.target ?? "فیلد یکتا");
  if (fields.includes("phone")) return "این موبایل قبلاً برای کاربر دیگری ثبت شده است.";
  if (fields.includes("email")) return "این ایمیل قبلاً برای کاربر دیگری ثبت شده است.";
  if (fields.includes("username")) return "این نام کاربری قبلاً گرفته شده است.";
  if (fields.includes("referralCode")) return "این کد معرفی قبلاً استفاده شده است.";
  return "یکی از فیلدهای یکتا قبلاً ثبت شده است.";
}

function buildUserProfileRecord(id: string, body: Record<string, unknown>, before?: AnyRecord): AnyRecord {
  const now = fa(new Date());
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const take = (key: string, fallback = "") => (has(key) ? cleanStr(body[key]) : cleanStr(before?.[key]) || fallback);
  const takeAny = (keys: string[], fallback = "") => {
    for (const key of keys) if (has(key)) return cleanStr(body[key]);
    for (const key of keys) {
      const value = cleanStr(before?.[key]);
      if (value) return value;
    }
    return fallback;
  };

  const role = normalizeCoreUserRole(body.userRole ?? body.role ?? before?.userRole ?? before?.role);
  const phone = take("phone");
  const status = normalizeUserStatus(body.status ?? before?.status);
  const name = take("name", take("displayName", id)) || id;
  const verified = normalizeBoolean(body.verified ?? body.profileCompleted ?? before?.verified ?? before?.profileCompleted);
  const data: AnyRecord = {
    ...(before ?? {}),
    id,
    title: name,
    name,
    username: take("username") || undefined,
    displayName: take("displayName", name),
    phone,
    maskedPhone: maskPhone(phone),
    email: take("email") || undefined,
    nationalCode: takeAny(["nationalCode", "idNumber"]) || undefined,
    birthDate: take("birthDate") || undefined,
    gender: take("gender") || undefined,
    province: take("province") || undefined,
    city: take("city") || undefined,
    address: take("address") || undefined,
    postalCode: take("postalCode") || undefined,
    avatarUrl: takeAny(["avatarUrl", "avatar"]) || undefined,
    bio: take("bio") || undefined,
    role,
    userRole: role,
    userRoleLabel: userRoleLabel(role),
    accessLevel: take("accessLevel", "standard"),
    status,
    credit: toSafeNumber(has("credit") ? body.credit : before?.credit, 0),
    walletBalance: toSafeNumber(has("walletBalance") ? body.walletBalance : before?.walletBalance, 0),
    trustScore: toSafeNumber(has("trustScore") ? body.trustScore : before?.trustScore, 0),
    riskLevel: normalizeRiskLevel(body.riskLevel ?? before?.riskLevel),
    kycStatus: take("kycStatus", "not_started"),
    verified,
    profileCompleted: verified,
    phoneVerified: normalizeBoolean(body.phoneVerified ?? before?.phoneVerified),
    emailVerified: normalizeBoolean(body.emailVerified ?? before?.emailVerified),
    twoFactorEnabled: normalizeBoolean(body.twoFactorEnabled ?? before?.twoFactorEnabled),
    restrictions: normalizeRestrictions(has("restrictions") ? body.restrictions : before?.restrictions),
    restrictionReason: takeAny(["restrictionReason", "reason"]) || undefined,
    loginBlockedUntil: take("loginBlockedUntil") || undefined,
    segment: take("segment") || undefined,
    source: take("source") || undefined,
    referralCode: take("referralCode") || undefined,
    tags: normalizeListValue(has("tags") ? body.tags : has("tagsText") ? body.tagsText : before?.tags ?? before?.tagsText),
    badges: normalizeListValue(has("badges") ? body.badges : has("badgesText") ? body.badgesText : before?.badges ?? before?.badgesText),
    internalNote: take("internalNote") || undefined,
    adminManaged: true,
    adminOnly: false,
    realUser: true,
    joinedAt: cleanStr(before?.joinedAt) || cleanStr(before?.createdAt) || now,
    createdAt: cleanStr(before?.createdAt) || now,
    updatedAt: now,
    stats: before?.stats ?? { payments: 0, refunds: 0, comments: 0, signals: 0 },
  };
  return stripUndefined(data);
}

function coreUserDataFromProfile(profile: AnyRecord) {
  const email = normalizeEmail(profile.email);
  return stripUndefined({
    phone: normalizeAdminPhone(profile.phone),
    email,
    name: cleanStr(profile.name) || null,
    username: normalizeOptionalString(profile.username) ?? null,
    role: normalizeCoreUserRole(profile.userRole ?? profile.role) as never,
    status: normalizeUserStatus(profile.status),
    riskLevel: normalizeRiskLevel(profile.riskLevel) as never,
    profileCompleted: Boolean(profile.verified ?? profile.profileCompleted),
    city: normalizeOptionalString(profile.city) ?? null,
    bio: normalizeOptionalString(profile.bio) ?? null,
    avatar: normalizeOptionalString(profile.avatarUrl ?? profile.avatar) ?? null,
    credit: toSafeNumber(profile.credit, 0),
    referralCode: normalizeOptionalString(profile.referralCode) ?? null,
  });
}

async function upsertUserProfile(id: string, profile: AnyRecord) {
  const rec = await prisma.adminRecord.findFirst({ where: { entity: "userAdminProfiles", recordId: { equals: id, mode: "insensitive" } } });
  if (rec) {
    await prisma.adminRecord.update({ where: { id: rec.id }, data: { data: profile, status: String(profile.status ?? "active"), riskLevel: String(profile.riskLevel ?? "low") } });
  } else {
    await prisma.adminRecord.create({ data: { entity: "userAdminProfiles", recordId: id, data: profile, status: String(profile.status ?? "active"), riskLevel: String(profile.riskLevel ?? "low") } });
  }
}
async function findUserProfile(id: string): Promise<AnyRecord | undefined> {
  const rec = await prisma.adminRecord.findFirst({ where: { entity: "userAdminProfiles", recordId: { equals: id, mode: "insensitive" } } });
  return rec?.data as AnyRecord | undefined;
}
async function getMergedUser(id: string): Promise<AnyRecord | undefined> {
  const [user, profile] = await Promise.all([
    prisma.user.findFirst({ where: { id: { equals: id, mode: "insensitive" } } }),
    findUserProfile(id),
  ]);
  if (!user && !profile) return undefined;
  const core: AnyRecord = user
    ? {
        id: user.id,
        name: user.name ?? "بدون نام",
        title: user.name ?? user.phone ?? user.email ?? "بدون نام",
        username: user.username ?? "",
        displayName: user.name ?? user.username ?? user.phone ?? user.email ?? "کاربر رواج",
        status: user.status,
        role: user.role ?? "explorer",
        userRole: user.role ?? "explorer",
        userRoleLabel: userRoleLabel(user.role ?? "explorer"),
        phone: user.phone ?? "",
        maskedPhone: maskPhone(user.phone),
        email: user.email ?? "",
        phoneVerified: Boolean(user.phoneVerifiedAt),
        emailVerified: Boolean(user.emailVerifiedAt),
        city: user.city ?? "",
        bio: user.bio ?? "",
        avatarUrl: user.avatar ?? "",
        avatar: user.avatar ?? "",
        credit: user.credit,
        profileCompleted: user.profileCompleted,
        verified: user.profileCompleted,
        riskLevel: user.riskLevel,
        referralCode: user.referralCode ?? "",
        referredById: user.referredById ?? "",
        lastLoginAt: user.lastLoginAt ? fa(user.lastLoginAt) : "—",
        createdAt: fa(user.createdAt),
        updatedAt: fa(user.updatedAt),
      }
    : { id };
  return { ...core, ...(profile ?? {}), id: user?.id ?? id };
}

export async function createAdminUser(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const name = cleanStr(body.name);
  if (!name) return { ok: false, status: 400, error: "نام کاربر الزامی است." };

  let profile: AnyRecord;
  try {
    const phone = normalizeAdminPhone(body.phone);
    const requestedId = cleanStr(body.id);
    const email = normalizeEmail(body.email);
    const uniqueChecks = [
      requestedId ? { id: requestedId } : null,
      { phone },
      email ? { email } : null,
      normalizeOptionalString(body.username) ? { username: normalizeOptionalString(body.username) } : null,
      normalizeOptionalString(body.referralCode) ? { referralCode: normalizeOptionalString(body.referralCode) } : null,
    ].filter(Boolean);
    const duplicate = await prisma.user.findFirst({
      where: { OR: uniqueChecks as never },
      select: { id: true, phone: true, email: true, username: true },
    }).catch(() => null);
    if (duplicate) return { ok: false, status: 409, error: "کاربری با این شناسه، موبایل، ایمیل یا نام کاربری قبلاً وجود دارد." };

    profile = buildUserProfileRecord(requestedId || `new-user`, { ...body, phone, name });
    const coreData = coreUserDataFromProfile(profile);
    const user = await prisma.user.create({ data: { ...(requestedId ? { id: requestedId } : {}), ...coreData } as never });
    profile = buildUserProfileRecord(user.id, { ...body, phone, name }, { ...profile, id: user.id, createdAt: fa(user.createdAt), joinedAt: fa(user.createdAt) });
    await upsertUserProfile(user.id, profile);
    await writeAdminRecordAudit(ctx, {
      actionType: "user_create_real",
      targetEntity: "users",
      targetId: user.id,
      after: profile,
      reason: cleanStr(body.internalNote) || `ساخت کاربر واقعی با نقش ${userRoleLabel(profile.userRole)}`,
    });

    return { ok: true, status: 201, message: "کاربر واقعی با موفقیت ساخته شد.", data: profile };
  } catch (error) {
    if (isUniqueConflict(error)) return { ok: false, status: 409, error: uniqueConflictMessage(error) };
    return { ok: false, status: 400, error: error instanceof Error ? error.message : "ساخت کاربر ناموفق بود." };
  }
}

export async function updateAdminUser(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کاربر معتبر نیست." };

  const before = await getMergedUser(recordId) ?? await findUserProfile(recordId);
  if (!before) return { ok: false, status: 404, error: "کاربر پیدا نشد." };

  try {
    const next = buildUserProfileRecord(recordId, body, before);
    const coreData = coreUserDataFromProfile(next);
    const existing = await prisma.user.findUnique({ where: { id: recordId } });
    if (existing) {
      const identityResets = {
        ...(Object.prototype.hasOwnProperty.call(body, "email") && normalizeEmail(body.email) !== normalizeEmail(existing.email)
          ? { emailVerifiedAt: null }
          : {}),
        ...(Object.prototype.hasOwnProperty.call(body, "phone") && cleanStr(body.phone) !== cleanStr(existing.phone)
          ? { phoneVerifiedAt: null }
          : {}),
      };
      await prisma.user.update({ where: { id: recordId }, data: { ...coreData, ...identityResets } as never });
      if ("emailVerifiedAt" in identityResets) next.emailVerified = false;
      if ("phoneVerifiedAt" in identityResets) next.phoneVerified = false;
      if (cleanStr(next.status) !== "active") await revokeUserSessions(recordId).catch(() => undefined);
    } else {
      // Converts old admin-only records from the previous panel versions into real auth users.
      await prisma.user.create({ data: { id: recordId, ...coreData } as never });
      next.convertedFromAdminOnly = true;
    }

    await upsertUserProfile(recordId, next);
    await writeAdminRecordAudit(ctx, {
      actionType: "user_update_real",
      targetEntity: "users",
      targetId: recordId,
      before,
      after: next,
      reason: cleanStr(body.restrictionReason) || cleanStr(body.internalNote) || "ویرایش واقعی کاربر توسط ادمین",
    });

    return { ok: true, message: "اطلاعات واقعی کاربر با موفقیت ذخیره شد.", data: next };
  } catch (error) {
    if (isUniqueConflict(error)) return { ok: false, status: 409, error: uniqueConflictMessage(error) };
    return { ok: false, status: 400, error: error instanceof Error ? error.message : "ویرایش کاربر ناموفق بود." };
  }
}

export async function deleteAdminUser(id: string, ctx: AdminRecordMutationContext, reason?: string, _mode: "soft" | "hard" = "soft"): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کاربر معتبر نیست." };
  const before = await getMergedUser(recordId) ?? await findUserProfile(recordId);
  if (!before) return { ok: false, status: 404, error: "کاربر پیدا نشد." };
  const deleteReason = cleanStr(reason) || "حذف نمایشی کاربر توسط ادمین";

  const next = buildUserProfileRecord(recordId, { ...before, status: "removed", restrictionReason: deleteReason }, before);
  await prisma.user.update({ where: { id: recordId }, data: { status: "removed" } }).catch(() => undefined);
  await revokeUserSessions(recordId).catch(() => undefined);
  await upsertUserProfile(recordId, next);
  await writeAdminRecordAudit(ctx, {
    actionType: "user_soft_delete",
    targetEntity: "users",
    targetId: recordId,
    before,
    after: next,
    reason: deleteReason,
  });
  return { ok: true, message: "کاربر به حذف نمایشی منتقل شد.", data: next };
}


// ─── تیکت‌ها و شکایت‌ها: عملیات واقعی پشتیبانی ───────────────────────────────
const SUPPORT_STATUSES = new Set(["open", "in_review", "waiting_user", "waiting_creator", "answered", "escalated", "resolved", "closed", "rejected", "removed"]);
const COMPLAINT_STATUSES = new Set(["open", "in_review", "waiting_evidence", "waiting_response", "escalated", "resolved", "rejected", "closed", "removed"]);
const PRIORITIES = new Set(["normal", "important", "urgent", "critical"]);
const RISKS = new Set(["low", "medium", "high", "critical"]);

function normalizePriority(value: unknown, fallback = "normal"): string {
  const priority = cleanStr(value) || fallback;
  return PRIORITIES.has(priority) ? priority : fallback;
}
function normalizeSupportStatus(value: unknown, fallback = "open"): string {
  const status = cleanStr(value) || fallback;
  return SUPPORT_STATUSES.has(status) ? status : fallback;
}
function normalizeComplaintStatus(value: unknown, fallback = "open"): string {
  const status = cleanStr(value) || fallback;
  return COMPLAINT_STATUSES.has(status) ? status : fallback;
}
function normalizeSupportRisk(value: unknown, fallback = "low"): string {
  const risk = cleanStr(value) || fallback;
  return RISKS.has(risk) ? risk : fallback;
}
function normalizeChannelList(value: unknown): string[] {
  const list = Array.isArray(value) ? value.map(cleanStr) : cleanStr(value).split(/[،,\n]/).map(cleanStr);
  return list.filter(Boolean).length ? list.filter(Boolean) : ["dashboard"];
}
function normalizeEvidenceIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean);
  return cleanStr(value).split(/[،,\n]/).map(cleanStr).filter(Boolean);
}
function parseOperationalTimeline(value: unknown): AnyRecord[] {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") as AnyRecord[] : [];
}
async function findOperationalRecord(entity: "tickets" | "complaints", recordId: string): Promise<AnyRecord | undefined> {
  const rec = await prisma.adminRecord.findFirst({ where: { entity, recordId: { equals: recordId, mode: "insensitive" } } });
  return rec?.data as AnyRecord | undefined;
}
async function upsertOperationalRecord(entity: "tickets" | "complaints", recordId: string, data: AnyRecord) {
  const status = String(data.status ?? "open");
  const riskLevel = String(data.riskLevel ?? "low");
  const rec = await prisma.adminRecord.findFirst({ where: { entity, recordId: { equals: recordId, mode: "insensitive" } } });
  if (rec) return prisma.adminRecord.update({ where: { id: rec.id }, data: { data, status, riskLevel } });
  return prisma.adminRecord.create({ data: { entity, recordId, data, status, riskLevel } });
}
function buildTimelineItem(kind: string, body: string, actor: AdminRecordMutationContext, extra?: AnyRecord): AnyRecord {
  return stripUndefined({
    id: `EVT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    body,
    actorAdminId: actor.actorAdminId,
    actorEmail: actor.actorEmail,
    createdAt: fa(new Date()),
    ...(extra ?? {}),
  });
}
function normalizeTicketMessages(ticketId: string, messages: AnyRecord[] | undefined, fallbackReply?: string, updatedAt?: Date | string): AnyRecord[] {
  const out: AnyRecord[] = [];
  const seen = new Set<string>();
  const push = (message: AnyRecord | undefined) => {
    if (!message) return;
    const id = cleanStr(message.id) || `MSG-${out.length + 1}`;
    const sender = cleanStr(message.sender) || "user";
    const body = cleanStr(message.body);
    if (!body) return;
    const signature = `${sender}:${body}`;
    if (seen.has(id) || seen.has(signature)) return;
    seen.add(id);
    seen.add(signature);
    out.push({ ...message, id, sender, body });
  };
  for (const message of messages ?? []) push(message);
  const reply = cleanStr(fallbackReply);
  if (reply) {
    push({
      id: `${ticketId}-legacy-reply`,
      sender: "support",
      body: reply,
      createdAt: updatedAt instanceof Date ? fa(updatedAt) : cleanStr(updatedAt) || fa(new Date()),
      legacy: true,
    });
  }
  return out;
}

async function notifyTicketAnswered(ticket: { id: string; userId: string | null; subject?: string | null }, replyText: string) {
  if (!ticket.userId) return;
  await dbCreateNotification({
    userId: ticket.userId,
    type: "support",
    actorName: "پشتیبانی رواج",
    title: "پاسخ تیکت شما ثبت شد",
    body: replyText.length > 140 ? `${replyText.slice(0, 137)}…` : replyText,
    entityType: null,
    entitySlug: `/me/support/${ticket.id}`,
    discussionId: ticket.id,
  });
}
async function getMergedTicket(recordId: string): Promise<AnyRecord | undefined> {
  const [ticket, overlay] = await Promise.all([
    prisma.supportTicket.findFirst({
      where: { id: { equals: recordId, mode: "insensitive" } },
      include: { user: true, messages: { orderBy: { createdAt: "asc" } } },
    }),
    findOperationalRecord("tickets", recordId),
  ]);
  if (!ticket && !overlay) return undefined;
  const core: AnyRecord = ticket
    ? {
        id: ticket.id,
        title: ticket.subject,
        subject: ticket.subject,
        body: ticket.message,
        message: ticket.message,
        status: ticket.status,
        category: ticket.category ?? "support",
        userId: ticket.userId ?? "",
        audienceId: ticket.userId ?? "",
        audienceName: ticket.user?.name ?? ticket.user?.phone ?? ticket.user?.email ?? "کاربر رواج",
        reply: ticket.reply ?? "",
        messages: ticket.messages.map((message) => ({ ...message, createdAt: fa(message.createdAt) })),
        createdAt: fa(ticket.createdAt),
        updatedAt: fa(ticket.updatedAt),
        realTicket: true,
      }
    : { id: recordId };
  const merged: AnyRecord = { ...core, ...(overlay ?? {}), id: ticket?.id ?? recordId };
  merged.messages = normalizeTicketMessages(
    merged.id,
    [
      ...((Array.isArray(core.messages) ? core.messages : []) as AnyRecord[]),
      ...((Array.isArray(overlay?.messages) ? overlay.messages : []) as AnyRecord[]),
    ],
    cleanStr(merged.reply),
    merged.updatedAt,
  );
  return merged;
}
async function getMergedComplaint(recordId: string): Promise<AnyRecord | undefined> {
  return findOperationalRecord("complaints", recordId);
}
function ticketOverlayFromBody(id: string, body: Record<string, unknown>, before?: AnyRecord): AnyRecord {
  const now = fa(new Date());
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const pick = (key: string, fallback = "") => has(key) ? cleanStr(body[key]) : cleanStr(before?.[key]) || fallback;
  const status = normalizeSupportStatus(body.status ?? before?.status, before?.status ?? "open");
  const title = pick("title", pick("subject", before?.title ?? before?.subject ?? id));
  return stripUndefined({
    ...(before ?? {}),
    id,
    title,
    subject: pick("subject", title),
    body: pick("body", pick("message", before?.body ?? before?.message ?? "")),
    message: pick("message", pick("body", before?.message ?? before?.body ?? "")),
    status,
    audienceType: pick("audienceType", before?.audienceType ?? "user"),
    audienceId: pick("audienceId", pick("userId", before?.audienceId ?? before?.userId ?? "")),
    audienceName: pick("audienceName", before?.audienceName ?? ""),
    ticketType: pick("ticketType", pick("category", before?.ticketType ?? before?.category ?? "support")),
    category: pick("category", pick("ticketType", before?.category ?? before?.ticketType ?? "support")),
    relatedEntityType: pick("relatedEntityType", before?.relatedEntityType ?? ""),
    relatedEntityId: pick("relatedEntityId", before?.relatedEntityId ?? ""),
    assignedAdminId: pick("assignedAdminId", before?.assignedAdminId ?? ""),
    assignedTeam: pick("assignedTeam", before?.assignedTeam ?? "Support"),
    priority: normalizePriority(body.priority ?? before?.priority, before?.priority ?? "normal"),
    riskLevel: normalizeSupportRisk(body.riskLevel ?? before?.riskLevel, before?.riskLevel ?? "low"),
    dueAt: pick("dueAt", before?.dueAt ?? ""),
    channels: has("channels") ? normalizeChannelList(body.channels) : normalizeChannelList(before?.channels),
    needsResponse: ["open", "in_review", "waiting_user", "waiting_creator", "escalated"].includes(status),
    reply: pick("reply", before?.reply ?? ""),
    internalNote: pick("internalNote", before?.internalNote ?? ""),
    closeReason: pick("closeReason", before?.closeReason ?? ""),
    publicMessage: pick("publicMessage", before?.publicMessage ?? ""),
    messages: Array.isArray(before?.messages) ? before?.messages : [],
    timeline: parseOperationalTimeline(before?.timeline),
    createdAt: cleanStr(before?.createdAt) || now,
    updatedAt: now,
    realTicket: Boolean(before?.realTicket),
    adminManaged: true,
  });
}
function complaintFromBody(id: string, body: Record<string, unknown>, before?: AnyRecord): AnyRecord {
  const now = fa(new Date());
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const pick = (key: string, fallback = "") => has(key) ? cleanStr(body[key]) : cleanStr(before?.[key]) || fallback;
  const status = normalizeComplaintStatus(body.status ?? before?.status, before?.status ?? "open");
  const title = pick("title", before?.title ?? id);
  return stripUndefined({
    ...(before ?? {}),
    id,
    title,
    status,
    body: pick("body", before?.body ?? ""),
    complainantUserId: pick("complainantUserId", pick("userId", before?.complainantUserId ?? before?.userId ?? "")),
    complainantName: pick("complainantName", before?.complainantName ?? ""),
    againstType: pick("againstType", before?.againstType ?? "product"),
    againstId: pick("againstId", before?.againstId ?? ""),
    complaintType: pick("complaintType", before?.complaintType ?? "general"),
    relatedEntityType: pick("relatedEntityType", before?.relatedEntityType ?? before?.againstType ?? ""),
    relatedEntityId: pick("relatedEntityId", before?.relatedEntityId ?? before?.againstId ?? ""),
    assignedAdminId: pick("assignedAdminId", before?.assignedAdminId ?? ""),
    assignedTeam: pick("assignedTeam", before?.assignedTeam ?? "Trust & Safety"),
    priority: normalizePriority(body.priority ?? before?.priority, before?.priority ?? "important"),
    riskLevel: normalizeSupportRisk(body.riskLevel ?? before?.riskLevel, before?.riskLevel ?? "medium"),
    dueAt: pick("dueAt", before?.dueAt ?? ""),
    evidenceIds: has("evidenceIds") ? normalizeEvidenceIds(body.evidenceIds) : normalizeEvidenceIds(before?.evidenceIds),
    decision: pick("decision", before?.decision ?? ""),
    enforcementAction: pick("enforcementAction", before?.enforcementAction ?? ""),
    enforcementIds: has("enforcementIds") ? normalizeEvidenceIds(body.enforcementIds) : normalizeEvidenceIds(before?.enforcementIds),
    internalNote: pick("internalNote", before?.internalNote ?? ""),
    closeReason: pick("closeReason", before?.closeReason ?? ""),
    publicMessage: pick("publicMessage", before?.publicMessage ?? ""),
    timeline: parseOperationalTimeline(before?.timeline),
    createdAt: cleanStr(before?.createdAt) || now,
    updatedAt: now,
    adminManaged: true,
  });
}

export async function createAdminTicket(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const subject = cleanStr(body.subject) || cleanStr(body.title);
  const message = cleanStr(body.body) || cleanStr(body.message);
  if (!subject) return { ok: false, status: 400, error: "موضوع تیکت الزامی است." };
  if (!message) return { ok: false, status: 400, error: "متن تیکت الزامی است." };

  const requestedId = cleanStr(body.id);
  const audienceId = cleanStr(body.audienceId ?? body.userId);
  const user = audienceId ? await prisma.user.findUnique({ where: { id: audienceId }, select: { id: true, name: true, phone: true } }).catch(() => null) : null;
  let recordId = requestedId || `TCK-${Date.now().toString(36).toUpperCase()}`;
  let realTicket = false;

  if (user) {
    const created = await prisma.supportTicket.create({
      data: {
        ...(requestedId ? { id: requestedId } : {}),
        userId: user.id,
        subject,
        message,
        category: cleanStr(body.category ?? body.ticketType) || null,
        status: normalizeSupportStatus(body.status, "open"),
        reply: cleanStr(body.reply) || null,
      },
    }).catch(() => null);
    if (created) {
      recordId = created.id;
      realTicket = true;
    }
  }

  const base = ticketOverlayFromBody(recordId, { ...body, subject, body: message, message, audienceId: audienceId || user?.id || "" }, { realTicket, audienceName: user?.name ?? user?.phone ?? "" });
  const timeline = [buildTimelineItem("create", "پرونده تیکت توسط ادمین ساخته شد.", ctx, { status: base.status })];
  const data = { ...base, timeline, adminOnly: !realTicket };
  await upsertOperationalRecord("tickets", recordId, data);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_create", targetEntity: "tickets", targetId: recordId, after: data, reason: cleanStr(body.internalNote) || "ساخت تیکت توسط ادمین" });
  return { ok: true, status: 201, message: realTicket ? "تیکت واقعی کاربر ساخته شد." : "تیکت مدیریتی ساخته شد.", data };
}

export async function updateAdminTicket(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه تیکت معتبر نیست." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  if (!before && !core) return { ok: false, status: 404, error: "تیکت پیدا نشد." };

  const replyText = cleanStr(body.replyText ?? body.replyMessage ?? body.adminReply);
  const noteText = cleanStr(body.noteText ?? body.caseNote);
  const closeReason = cleanStr(body.closeReason);
  const statusFromBody = body.status !== undefined ? normalizeSupportStatus(body.status, before?.status ?? core?.status ?? "open") : undefined;
  const next = ticketOverlayFromBody(recordId, body, before ?? { id: recordId, status: core?.status ?? "open", subject: core?.subject, body: core?.message, message: core?.message, reply: core?.reply ?? "", realTicket: Boolean(core) });
  const timeline = parseOperationalTimeline(before?.timeline);
  let createdSupportMessage: AnyRecord | null = null;

  if (replyText) {
    timeline.unshift(buildTimelineItem("reply", replyText, ctx, { public: true }));
    next.reply = replyText;
    next.status = statusFromBody ?? "answered";
    next.needsResponse = false;
    if (core) {
      const duplicateSince = new Date(Date.now() - 10_000);
      const duplicate = await prisma.supportMessage.findFirst({
        where: {
          ticketId: core.id,
          sender: "support",
          body: replyText,
          createdAt: { gte: duplicateSince },
        },
        orderBy: { createdAt: "desc" },
      }).catch(() => null);
      createdSupportMessage = duplicate
        ? { id: duplicate.id, sender: duplicate.sender, body: duplicate.body, createdAt: fa(duplicate.createdAt) }
        : await prisma.supportMessage.create({ data: { ticketId: core.id, sender: "support", body: replyText } })
            .then((m) => ({ id: m.id, sender: m.sender, body: m.body, createdAt: fa(m.createdAt) }))
            .catch(() => null);
      await notifyTicketAnswered(core, replyText);
    } else {
      createdSupportMessage = {
        id: `MSG-${Date.now().toString(36).toUpperCase()}`,
        sender: "support",
        body: replyText,
        createdAt: fa(new Date()),
      };
    }
  }
  if (noteText) timeline.unshift(buildTimelineItem("note", noteText, ctx, { internal: true }));
  if (closeReason) {
    timeline.unshift(buildTimelineItem("close", closeReason, ctx, { internal: true }));
    next.status = statusFromBody ?? "closed";
    next.closeReason = closeReason;
    next.needsResponse = false;
  }
  if (body.status !== undefined && !replyText && !closeReason) timeline.unshift(buildTimelineItem("status", `تغییر وضعیت به ${next.status}`, ctx, { status: next.status }));
  if (body.assignedAdminId !== undefined || body.assignedTeam !== undefined) timeline.unshift(buildTimelineItem("assign", `ارجاع به ${next.assignedAdminId || next.assignedTeam || "تیم پشتیبانی"}`, ctx));
  next.timeline = timeline;
  if (createdSupportMessage) next.messages = normalizeTicketMessages(recordId, [...(Array.isArray(next.messages) ? next.messages : []), createdSupportMessage], next.reply, next.updatedAt);
  else next.messages = normalizeTicketMessages(recordId, Array.isArray(next.messages) ? next.messages : [], next.reply, next.updatedAt);
  next.updatedAt = fa(new Date());

  if (core) {
    await prisma.supportTicket.update({
      where: { id: core.id },
      data: stripUndefined({
        subject: next.subject,
        message: next.body || next.message,
        category: next.category || next.ticketType || null,
        status: next.status,
        reply: next.reply || null,
      }) as never,
    }).catch(() => undefined);
  }

  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_update", targetEntity: "tickets", targetId: recordId, before, after: next, reason: noteText || closeReason || cleanStr(body.internalNote) || "ویرایش تیکت توسط ادمین" });
  return { ok: true, message: "تیکت با موفقیت به‌روزرسانی شد.", data: next };
}

export async function updateAdminTicketMessage(ticketId: string, messageId: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const recordId = cleanStr(ticketId);
  const msgId = cleanStr(messageId);
  const nextBody = cleanStr(body.body ?? body.message ?? body.text);
  if (!recordId || !msgId) return { ok: false, status: 400, error: "شناسه تیکت یا پیام معتبر نیست." };
  if (!nextBody) return { ok: false, status: 400, error: "متن پیام نمی‌تواند خالی باشد." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  if (!before && !core) return { ok: false, status: 404, error: "تیکت پیدا نشد." };

  const next = ticketOverlayFromBody(recordId, {}, before ?? { id: recordId, status: core?.status ?? "open", subject: core?.subject, body: core?.message, message: core?.message, reply: core?.reply ?? "", realTicket: Boolean(core) });
  let updated = false;

  if (msgId === `${recordId}-init`) {
    next.body = nextBody;
    next.message = nextBody;
    if (core) await prisma.supportTicket.update({ where: { id: core.id }, data: { message: nextBody } }).catch(() => undefined);
    updated = true;
  } else if (msgId === `${recordId}-legacy-reply`) {
    next.reply = nextBody;
    if (core) await prisma.supportTicket.update({ where: { id: core.id }, data: { reply: nextBody } }).catch(() => undefined);
    updated = true;
  } else if (core) {
    const message = await prisma.supportMessage.findFirst({ where: { id: msgId, ticketId: core.id } }).catch(() => null);
    if (message) {
      await prisma.supportMessage.update({ where: { id: message.id }, data: { body: nextBody } }).catch(() => undefined);
      updated = true;
    }
  }

  if (!updated) return { ok: false, status: 404, error: "پیام پیدا نشد یا قابل ویرایش نیست." };
  next.messages = normalizeTicketMessages(
    recordId,
    (Array.isArray(next.messages) ? next.messages : []).map((m) => String(m.id) === msgId ? { ...m, body: nextBody, edited: true } : m),
    next.reply,
    next.updatedAt,
  );
  if (msgId === `${recordId}-init` && !next.messages.some((m: AnyRecord) => String(m.id) === msgId)) {
    next.messages = normalizeTicketMessages(recordId, [{ id: msgId, sender: "user", body: nextBody, createdAt: next.createdAt, systemInitial: true }, ...next.messages], next.reply, next.updatedAt);
  }
  next.timeline = [buildTimelineItem("message_edit", `ویرایش پیام ${msgId}`, ctx, { messageId: msgId }), ...parseOperationalTimeline(before?.timeline)];
  next.updatedAt = fa(new Date());
  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_message_update", targetEntity: "tickets", targetId: recordId, before, after: { messageId: msgId, body: nextBody }, reason: cleanStr(body.reason) || "ویرایش پیام تیکت توسط ادمین" });
  return { ok: true, message: "پیام تیکت ویرایش شد.", data: next };
}

export async function deleteAdminTicketMessage(ticketId: string, messageId: string, ctx: AdminRecordMutationContext, reason?: string): Promise<MutationResult> {
  const recordId = cleanStr(ticketId);
  const msgId = cleanStr(messageId);
  if (!recordId || !msgId) return { ok: false, status: 400, error: "شناسه تیکت یا پیام معتبر نیست." };
  if (msgId === `${recordId}-init`) return { ok: false, status: 400, error: "پیام اولیه تیکت قابل حذف نیست؛ فقط می‌توانی ویرایشش کنی." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  if (!before && !core) return { ok: false, status: 404, error: "تیکت پیدا نشد." };
  const next = ticketOverlayFromBody(recordId, {}, before ?? { id: recordId, status: core?.status ?? "open", subject: core?.subject, body: core?.message, message: core?.message, reply: core?.reply ?? "", realTicket: Boolean(core) });
  let deleted = false;
  if (msgId === `${recordId}-legacy-reply`) {
    next.reply = "";
    if (core) await prisma.supportTicket.update({ where: { id: core.id }, data: { reply: null } }).catch(() => undefined);
    deleted = true;
  } else if (core) {
    const message = await prisma.supportMessage.findFirst({ where: { id: msgId, ticketId: core.id } }).catch(() => null);
    if (message) {
      await prisma.supportMessage.update({
        where: { id: message.id },
        data: { body: "[پیام توسط ادمین حذف شده است]" },
      }).catch(() => undefined);
      deleted = true;
    }
  }
  if (!deleted) return { ok: false, status: 404, error: "پیام پیدا نشد یا قابل حذف نیست." };
  next.messages = normalizeTicketMessages(recordId, (Array.isArray(next.messages) ? next.messages : []).filter((m) => String(m.id) !== msgId), next.reply, next.updatedAt);
  next.timeline = [buildTimelineItem("message_delete", cleanStr(reason) || `حذف پیام ${msgId}`, ctx, { messageId: msgId, internal: true }), ...parseOperationalTimeline(before?.timeline)];
  next.updatedAt = fa(new Date());
  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_message_delete", targetEntity: "tickets", targetId: recordId, before, after: { messageId: msgId, deleted: true }, reason: cleanStr(reason) || "حذف پیام تیکت توسط ادمین" });
  return { ok: true, message: "پیام تیکت حذف شد.", data: next };
}

export async function deleteAdminTicket(id: string, ctx: AdminRecordMutationContext, reason?: string, _mode: "soft" | "hard" = "soft"): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه تیکت معتبر نیست." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  if (!before) return { ok: false, status: 404, error: "تیکت پیدا نشد." };
  const deleteReason = cleanStr(reason) || "حذف تیکت توسط ادمین";
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  const next = ticketOverlayFromBody(recordId, { ...before, status: "removed", closeReason: deleteReason }, before);
  next.timeline = [buildTimelineItem("remove", deleteReason, ctx, { internal: true }), ...parseOperationalTimeline(before.timeline)];
  if (core) await prisma.supportTicket.update({ where: { id: recordId }, data: { status: "removed" } }).catch(() => undefined);
  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_soft_delete", targetEntity: "tickets", targetId: recordId, before, after: next, reason: deleteReason });
  return { ok: true, message: "تیکت به حذف نمایشی منتقل شد.", data: next };
}

export async function createAdminComplaint(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const title = cleanStr(body.title) || cleanStr(body.subject);
  if (!title) return { ok: false, status: 400, error: "عنوان شکایت الزامی است." };
  const recordId = cleanStr(body.id) || `CMPA-${Date.now().toString(36).toUpperCase()}`;
  const existing = await findOperationalRecord("complaints", recordId);
  if (existing) return { ok: false, status: 409, error: "شکایتی با این شناسه قبلاً وجود دارد." };
  const data = complaintFromBody(recordId, { ...body, title }, undefined);
  data.timeline = [buildTimelineItem("create", "پرونده شکایت توسط ادمین ساخته شد.", ctx, { status: data.status })];
  await upsertOperationalRecord("complaints", recordId, data);
  await writeAdminRecordAudit(ctx, { actionType: "complaint_create", targetEntity: "complaints", targetId: recordId, after: data, reason: cleanStr(body.internalNote) || "ساخت شکایت توسط ادمین" });
  return { ok: true, status: 201, message: "شکایت با موفقیت ساخته شد.", data };
}

export async function updateAdminComplaint(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه شکایت معتبر نیست." };
  const before = await getMergedComplaint(recordId) ?? await findOperationalRecord("complaints", recordId);
  if (!before) return { ok: false, status: 404, error: "شکایت پیدا نشد." };
  const decisionText = cleanStr(body.decisionText ?? body.decision);
  const noteText = cleanStr(body.noteText ?? body.caseNote);
  const enforcementText = cleanStr(body.enforcementText ?? body.enforcementAction);
  const closeReason = cleanStr(body.closeReason);
  const next = complaintFromBody(recordId, body, before);
  const timeline = parseOperationalTimeline(before.timeline);
  if (decisionText) {
    timeline.unshift(buildTimelineItem("decision", decisionText, ctx, { publicMessage: cleanStr(body.publicMessage) }));
    next.decision = decisionText;
    next.status = normalizeComplaintStatus(body.status, "resolved");
  }
  if (enforcementText) {
    timeline.unshift(buildTimelineItem("enforcement", enforcementText, ctx, { internal: true }));
    next.enforcementAction = enforcementText;
  }
  if (noteText) timeline.unshift(buildTimelineItem("note", noteText, ctx, { internal: true }));
  if (closeReason) {
    timeline.unshift(buildTimelineItem("close", closeReason, ctx, { internal: true }));
    next.closeReason = closeReason;
    next.status = normalizeComplaintStatus(body.status, "closed");
  }
  if (body.status !== undefined && !decisionText && !closeReason) timeline.unshift(buildTimelineItem("status", `تغییر وضعیت به ${next.status}`, ctx, { status: next.status }));
  if (body.assignedAdminId !== undefined || body.assignedTeam !== undefined) timeline.unshift(buildTimelineItem("assign", `ارجاع به ${next.assignedAdminId || next.assignedTeam || "Trust & Safety"}`, ctx));
  next.timeline = timeline;
  next.updatedAt = fa(new Date());
  await upsertOperationalRecord("complaints", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "complaint_update", targetEntity: "complaints", targetId: recordId, before, after: next, reason: decisionText || noteText || closeReason || cleanStr(body.internalNote) || "ویرایش شکایت توسط ادمین" });
  return { ok: true, message: "پرونده شکایت با موفقیت به‌روزرسانی شد.", data: next };
}

export async function deleteAdminComplaint(id: string, ctx: AdminRecordMutationContext, reason?: string, _mode: "soft" | "hard" = "soft"): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه شکایت معتبر نیست." };
  const before = await getMergedComplaint(recordId) ?? await findOperationalRecord("complaints", recordId);
  if (!before) return { ok: false, status: 404, error: "شکایت پیدا نشد." };
  const deleteReason = cleanStr(reason) || "حذف شکایت توسط ادمین";
  const next = complaintFromBody(recordId, { ...before, status: "removed", closeReason: deleteReason }, before);
  next.timeline = [buildTimelineItem("remove", deleteReason, ctx, { internal: true }), ...parseOperationalTimeline(before.timeline)];
  await upsertOperationalRecord("complaints", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "complaint_soft_delete", targetEntity: "complaints", targetId: recordId, before, after: next, reason: deleteReason });
  return { ok: true, message: "شکایت به حذف نمایشی منتقل شد.", data: next };
}

// ─── Write: persist an admin action ──────────────────────────────────────────

function validStatusFor(entity: EntityKind, status: string): boolean {
  if (["products", "needs", "campaigns"].includes(entity)) return REVIEW_STATUS.has(status);
  if (entity === "payments") return PAYMENT_STATUS.has(status);
  return true; // users / creators have free-form string status
}

// status is validated against the entity's enum (validStatusFor) before update,
// so the runtime value is always a legal enum member; cast to satisfy Prisma types.
const CORE_DELEGATE: Partial<Record<EntityKind, { update: (id: string, status: string) => Promise<unknown>; find: (id: string) => Promise<{ status: string } | null> }>> = {
  products: { find: (id) => prisma.product.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.product.update({ where: { id }, data: { status: status as never } }) },
  needs: { find: (id) => prisma.need.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.need.update({ where: { id }, data: { status: status as never } }) },
  campaigns: { find: (id) => prisma.campaign.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.campaign.update({ where: { id }, data: { status: status as never } }) },
  payments: { find: (id) => prisma.payment.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.payment.update({ where: { id }, data: { status: status as never } }) },
  users: { find: (id) => prisma.user.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.user.update({ where: { id }, data: { status } }) },
  creators: { find: (id) => prisma.creator.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.creator.update({ where: { id }, data: { status } }) },
  settlements: { find: (id) => prisma.campaignSettlement.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.campaignSettlement.update({ where: { id }, data: { status, ...(status === "settled" ? { settledAt: new Date(), processedAt: new Date() } : status === "processing" ? { processedAt: new Date() } : {}) } }) },
};

type ActionParams = {
  entity: EntityKind;
  id: string;
  decisionType?: string;
  reasonCode?: string;
  internalNote?: string;
  publicMessage?: string;
  actorEmail?: string;
  actorAdminId?: string;
  nextStatus?: string;
  secondApprovalRequired?: boolean;
  bypassSecondApproval?: boolean;
  approvalId?: string;
  expectedStatus?: string;
  ipAddress?: string;
  userAgent?: string;
};

// با Refund یک پرداخت، اثرش روی پیشرفت مالیِ کمپین/نیاز معکوس می‌شود
async function reversePaymentEffect(paymentId: string) {
  const pay = await prisma.payment.findUnique({ where: { id: paymentId }, select: { amount: true, campaignId: true, metadata: true } });
  if (!pay) return;
  if (pay.campaignId) {
    await prisma.campaign.update({ where: { id: pay.campaignId }, data: { currentAmount: { decrement: pay.amount }, supporterCount: { decrement: 1 } } }).catch(() => {});
  }
  const meta = (pay.metadata ?? {}) as Record<string, unknown>;
  if (meta.entityKind === "need" && typeof meta.entitySlug === "string") {
    await prisma.need.update({ where: { slug: meta.entitySlug }, data: { collectedAmount: { decrement: pay.amount } } }).catch(() => {});
  }
}

async function deleteRecord(entity: EntityKind, id: string): Promise<boolean> {
  if (CORE_ENTITIES.includes(entity)) {
    const delegate = CORE_DELEGATE[entity];
    if (!delegate) return false;
    const current = await delegate.find(id);
    if (!current) return false;
    if (entity === "payments") return false;
    await delegate.update(id, "removed");
    if (entity === "users") await revokeUserSessions(id).catch(() => undefined);
    return true;
  }
  const rec = await prisma.adminRecord.findFirst({ where: { entity: String(entity), recordId: { equals: id, mode: "insensitive" } } });
  if (!rec) return false;
  const data = { ...((rec.data ?? {}) as AnyRecord), status: "removed", removedAt: new Date().toISOString() };
  await prisma.adminRecord.update({ where: { id: rec.id }, data: { status: "removed", data } });
  return true;
}

async function currentActionStatus(entity: EntityKind, id: string) {
  if (CORE_ENTITIES.includes(entity)) {
    const delegate = CORE_DELEGATE[entity];
    return delegate ? delegate.find(id) : null;
  }
  const rec = await prisma.adminRecord.findFirst({
    where: { entity: String(entity), recordId: { equals: id, mode: "insensitive" } },
  });
  return rec ? { status: getStatus(rec.data as AnyRecord) } : null;
}

export async function applyAction(params: ActionParams) {
  const { entity, id } = params;
  let beforeStatus = "active";
  let afterStatus = params.nextStatus ?? "";

  if (params.bypassSecondApproval && params.expectedStatus) {
    const current = await currentActionStatus(entity, id);
    if (!current) return { notFound: true as const };
    if (current.status !== params.expectedStatus) {
      throw new Error("وضعیت هدف از زمان ثبت درخواست تغییر کرده است؛ درخواست تأیید باید دوباره ساخته شود.");
    }
  }

  if (params.secondApprovalRequired && !params.bypassSecondApproval) {
    const current = await currentActionStatus(entity, id);
    if (!current) return { notFound: true as const };
    beforeStatus = current.status;
    const approval = await createApprovalRequest({
      actionKind: "admin.entity_action",
      targetEntity: String(entity),
      targetId: id,
      actionType: params.decisionType ?? "admin_decision",
      payload: {
        entity,
        id,
        decisionType: params.decisionType,
        reasonCode: params.reasonCode,
        internalNote: params.internalNote,
        publicMessage: params.publicMessage,
        nextStatus: params.nextStatus,
        expectedStatus: beforeStatus,
      },
      requiredPermissions: requiredPermissionsForSlug(
        ENTITY_TO_SLUG[entity as keyof typeof ENTITY_TO_SLUG],
        String(params.decisionType ?? "").toLowerCase().includes("delete") ? "delete" : "update",
      ),
      permissionMode: "any",
      requestedByAdminId: params.actorAdminId ?? "unknown",
      requestedByEmail: params.actorEmail ?? "unknown",
      requestIp: params.ipAddress,
      requestUserAgent: params.userAgent,
      title: `تأیید دوم ${params.decisionType ?? "عملیات"} روی ${String(entity)}`,
      riskLevel: "high",
    });
    const audit = await writeAdminRecordAudit(
      {
        actorAdminId: params.actorAdminId,
        actorEmail: params.actorEmail,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      {
        actionType: "second_approval_requested",
        targetEntity: String(entity),
        targetId: id,
        before: { status: beforeStatus },
        after: { status: beforeStatus, approvalId: approval.id },
        reason: params.internalNote ?? params.reasonCode,
      },
    );
    return {
      notFound: false as const,
      pendingApproval: true as const,
      before: { id, status: beforeStatus },
      after: { id, status: beforeStatus },
      audit: { ...audit, beforeValue: JSON.stringify(audit.beforeValue), afterValue: JSON.stringify(audit.afterValue), createdAt: audit.createdAt.toISOString() },
      decision: null,
      approvalId: approval.id,
    };
  }

  if (params.decisionType === "delete") {
    const ok = await deleteRecord(entity, id);
    if (!ok) return { notFound: true as const };
    afterStatus = "deleted";
  } else if (CORE_ENTITIES.includes(entity)) {
    if (entity === "creators" && params.decisionType === "verify") {
      const current = await prisma.creator.findUnique({ where: { id }, select: { status: true, verification: true } });
      if (!current) return { notFound: true as const };
      beforeStatus = current.status;
      await prisma.creator.update({ where: { id }, data: { status: "active", verification: "verified" } });
      afterStatus = "active";
    } else {
      const delegate = CORE_DELEGATE[entity];
      if (!delegate) throw new Error("unknown core entity");
      const current = await delegate.find(id);
      if (!current) return { notFound: true as const };
      beforeStatus = current.status;
      afterStatus = params.nextStatus || nextStatusFor(entity, beforeStatus);
      if (validStatusFor(entity, afterStatus)) {
        await delegate.update(id, afterStatus);
        if (entity === "users" && afterStatus !== "active") {
          await revokeUserSessions(id).catch(() => undefined);
        }
        // Refund واقعی: با برگشتِ یک پرداخت، اثر مالی روی کمپین/نیاز معکوس می‌شود
        if (entity === "payments" && afterStatus === "refunded" && beforeStatus !== "refunded") {
          await reversePaymentEffect(id);
        }
      } else {
        afterStatus = beforeStatus; // keep — action is still audited below
      }
    }
  } else {
    const rec = await prisma.adminRecord.findFirst({
      where: { entity: String(entity), recordId: { equals: id, mode: "insensitive" } },
    });
    if (!rec) return { notFound: true as const };
    beforeStatus = getStatus(rec.data as AnyRecord);
    afterStatus = params.nextStatus || nextStatusFor(entity, beforeStatus);
    const data: AnyRecord = { ...(rec.data as AnyRecord), status: afterStatus, updatedAt: fa(new Date()) };
    if (
      entity === "productEditRequests" &&
      ["approved", "published"].includes(afterStatus) &&
      !data.appliedAt
    ) {
      const ownerUserId = cleanStr(data.ownerUserId);
      const proposedFields = data.proposedFields && typeof data.proposedFields === "object" && !Array.isArray(data.proposedFields)
        ? data.proposedFields as Record<string, unknown>
        : null;
      const contentType = cleanStr(data.contentType) || (data.productSlug ? "product" : data.needSlug ? "need" : data.campaignSlug ? "campaign" : "");
      const contentSlug = cleanStr(data.contentSlug ?? data.productSlug ?? data.needSlug ?? data.campaignSlug);
      if (!contentType || !contentSlug || !ownerUserId || !proposedFields) {
        throw new Error("اطلاعات درخواست ویرایش محتوا ناقص است.");
      }
      const applied = contentType === "need"
        ? await dbApplyApprovedNeedEdit({ needSlug: contentSlug, ownerUserId, proposedFields })
        : contentType === "campaign"
          ? await dbApplyApprovedCampaignEdit({ campaignSlug: contentSlug, ownerUserId, proposedFields })
          : await dbApplyApprovedProductEdit({ productSlug: contentSlug, ownerUserId, proposedFields });
      if (!applied.ok) throw new Error(applied.error);
      await markManagedMediaAttachedFromValue(proposedFields);
      data.appliedAt = new Date().toISOString();
      data.appliedBy = params.actorEmail ?? params.actorAdminId ?? "admin";
      data.appliedContentType = contentType;
    }
    await prisma.adminRecord.update({ where: { id: rec.id }, data: { data, status: afterStatus } });
    if (["banners", "todayItems", "promotions"].includes(String(entity))) {
      revalidateTag("homepage-cms", "max");
    }
  }

  const audit = await writeAdminRecordAudit(
    {
      actorAdminId: params.actorAdminId,
      actorEmail: params.actorEmail,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
    {
      actionType: params.decisionType ?? "admin_decision",
      targetEntity: String(entity),
      targetId: id,
      before: { status: beforeStatus },
      after: { status: afterStatus, approvalId: params.approvalId },
      reason: params.internalNote ?? params.reasonCode ?? null,
    },
  );

  const now = new Date().toISOString();
  const decisionId = `DEC-${Date.now()}`;
  const decision = {
    id: decisionId, actorAdminId: params.actorEmail ?? params.actorAdminId ?? "admin",
    entityType: String(entity), entityId: id, decisionType: params.decisionType ?? "approve",
    reasonCode: params.reasonCode ?? "quality_review", internalNote: params.internalNote ?? "بدون یادداشت",
    publicMessage: params.publicMessage ?? "", evidenceIds: [], systemEffect: `status:${beforeStatus}->${afterStatus}`,
    secondApprovalRequired: Boolean(params.secondApprovalRequired || params.approvalId), auditLogId: audit.id, approvalId: params.approvalId, createdAt: now,
  };
  await prisma.adminRecord.create({
    data: { entity: "adminDecisions", recordId: decisionId, data: decision, status: afterStatus },
  });

  const approvalId = params.approvalId;

  const eventId = `EVT-${Date.now()}`;
  await prisma.adminRecord.create({
    data: {
      entity: "events", recordId: eventId,
      data: { id: eventId, eventType: `${String(entity)}.${params.decisionType ?? "decision"}`, entityType: String(entity), entityId: id, payload: { before: beforeStatus, after: afterStatus, approvalId }, createdAt: now },
    },
  });

  return {
    notFound: false as const,
    before: { id, status: beforeStatus },
    after: { id, status: afterStatus },
    audit: { ...audit, beforeValue: JSON.stringify(audit.beforeValue), afterValue: JSON.stringify(audit.afterValue), createdAt: audit.createdAt.toISOString() },
    decision,
    approvalId,
  };
}

export async function revealSensitive(body: {
  actorEmail?: string;
  actorAdminId?: string;
  entityType?: string;
  entityId?: string;
  fieldGroup?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const log = {
    id: `SVL-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    actorAdminId: body.actorAdminId ?? null,
    actorEmail: body.actorEmail ?? null,
    entityType: body.entityType ?? "unknown",
    entityId: body.entityId ?? "—",
    fieldGroup: body.fieldGroup ?? "sensitive",
    reason: body.reason ?? "مشاهده حساس",
    ipAddress: body.ipAddress?.slice(0, 128) ?? null,
    userAgent: body.userAgent?.slice(0, 1000) ?? null,
    createdAt: new Date().toISOString(),
  };
  await prisma.adminRecord.create({
    data: { entity: "sensitiveViewLogs", recordId: log.id, data: log },
  });
  await writeAdminAudit(
    {
      actorAdminId: body.actorAdminId,
      actorEmail: body.actorEmail,
      ipAddress: body.ipAddress,
      userAgent: body.userAgent,
    },
    {
      actionType: "sensitive_field_view",
      targetEntity: log.entityType,
      targetId: log.entityId,
      before: { masked: true },
      after: { fieldGroup: log.fieldGroup, revealed: true },
      reason: log.reason,
    },
  );
  return log;
}
