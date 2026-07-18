import crypto from "crypto";
import { PaymentMethod, PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit, writeAdminAudit } from "@/lib/admin/audit-service";
import { dbCreateNotification } from "@/lib/data/notifications";
import { CAMPAIGN_CURRENCY } from "@/lib/campaign-finance";
import { reconcileCampaignFinancials, reconcileNeedFinancials, refundPaymentAndReconcile } from "@/lib/payments/reconciliation";
import { externalPaymentFingerprint } from "@/lib/payments/external-reference";

// ─────────────────────────────────────────────────────────────────────────────
// لایهٔ عملیاتِ واقعیِ ادمین.
//
// تا پیش از این، تنها مسیرِ نوشتنِ پنل `applyAction` بود که فقط `status` را عوض
// می‌کرد. این فایل عملیاتِ واقعیِ «کاری» را اضافه می‌کند: ثبت دستیِ حمایت، تنظیم
// اعتبار، ویرایش پروفایل، ارسال اعلان و… هر عملیات یک تابعِ مستقل است، روی DB
// واقعی اثر می‌گذارد و از یک wrapperِ مشترکِ Audit (hash-chain) عبور می‌کند.
//
// افزودنِ عملیاتِ جدید = افزودنِ یک تابع به `OPERATIONS`. (همین، نه یک فرمِ عمومیِ
// دیگر.)
// ─────────────────────────────────────────────────────────────────────────────

export type OperationContext = {
  actorEmail?: string;
  actorAdminId?: string;
  ipAddress?: string;
  userAgent?: string;
  approvalId?: string;
  bypassSecondApproval?: boolean;
};
export type OperationResult =
  | { ok: true; message: string; data?: Record<string, unknown> }
  | { ok: false; status?: number; error: string };

type Payload = Record<string, unknown>;

// اعداد فارسی/جداکنندهٔ هزارگان را هم می‌پذیرد
function toNumber(value: unknown): number {
  const en = String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^\d-]/g, "");
  return Number(en) || 0;
}
function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
function faMoney(n: number): string {
  return `${new Intl.NumberFormat("fa-IR").format(n)} تومان`;
}

// ─── Audit مشترک (hash-chain، هم‌شکل با applyAction) ──────────────────────────
async function writeAudit(
  ctx: OperationContext,
  a: { actionType: string; targetEntity: string; targetId: string; before?: unknown; after?: unknown; reason?: string | null },
) {
  return writeAdminAudit(ctx, {
    actionType: a.actionType,
    targetEntity: a.targetEntity,
    targetId: a.targetId,
    before: a.before,
    after: a.after,
    reason: a.reason,
  });
}

const PAYMENT_METHODS = new Set<string>(Object.values(PaymentMethod));

// ─── ۱) ثبت دستیِ حمایت (سناریوی اصلی) ───────────────────────────────────────
// کاربر پرداخت کرده ولی حمایتش ثبت نشده → ادمین دستی ثبتش می‌کند: یک Payment موفق
// می‌سازد، حمایت کاربر را روی کمپین/نیاز ثبت می‌کند و پیشرفت مالی را افزایش می‌دهد.
async function registerSupport(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const amount = toNumber(p.amount);
  if (amount <= 0) return { ok: false, status: 400, error: "مبلغ حمایت باید بزرگ‌تر از صفر باشد." };

  const hasCampaignTarget = Boolean(str(p.campaignId) || str(p.campaignSlug));
  const hasNeedTarget = Boolean(str(p.needId) || str(p.needSlug));
  if (hasCampaignTarget === hasNeedTarget) {
    return { ok: false, status: 400, error: "برای ثبت حمایت باید دقیقاً یک همراهی یا یک نیاز را انتخاب کنی." };
  }

  // The first lookup resolves a slug to a stable ID for the lock. Availability
  // and all mutable fields are checked again inside the transaction.
  const campaign = hasCampaignTarget
    ? (p.campaignId
        ? await prisma.campaign.findUnique({ where: { id: str(p.campaignId) }, select: { id: true } })
        : await prisma.campaign.findUnique({ where: { slug: str(p.campaignSlug) }, select: { id: true } }))
    : null;
  const need = hasNeedTarget
    ? (p.needId
        ? await prisma.need.findUnique({ where: { id: str(p.needId) }, select: { id: true } })
        : await prisma.need.findUnique({ where: { slug: str(p.needSlug) }, select: { id: true } }))
    : null;
  if (!campaign && !need) return { ok: false, status: 404, error: "همراهی یا نیازِ هدف پیدا نشد (id یا slug را بررسی کن)." };

  // کاربرِ حمایت‌کننده (اختیاری — می‌تواند ناشناس/مهمان باشد)
  const requestedUserId = str(p.userId) || null;
  const user = requestedUserId
    ? await prisma.user.findUnique({ where: { id: requestedUserId }, select: { id: true, name: true, phone: true } })
    : null;
  if (requestedUserId && !user) return { ok: false, status: 404, error: "کاربرِ موردنظر پیدا نشد." };

  const entityKind: "campaign" | "need" = campaign ? "campaign" : "need";
  const targetId = campaign?.id ?? need!.id;
  const method: PaymentMethod = PAYMENT_METHODS.has(str(p.method)) ? (str(p.method) as PaymentMethod) : PaymentMethod.manual_card_to_card;
  const reference = str(p.reference);
  if (!ctx.approvalId && !ctx.bypassSecondApproval) return { ok: false, status: 409, error: "ثبت مالی واقعی فقط پس از تأیید ادمین دوم مجاز است." };
  if (str(p.confirmedRealPayment) !== "yes") return { ok: false, status: 400, error: "تأیید مشاهده سند پرداخت واقعی الزامی است." };
  if (reference.length < 6) return { ok: false, status: 400, error: "شماره مرجع معتبرِ پرداخت بیرون از رواج را وارد کن." };

  const externalReferenceFingerprint = externalPaymentFingerprint({ method, reference, targetKind: entityKind, targetId });
  const transactionResult = await prisma.$transaction(async (tx) => {
    // READ COMMITTED plus advisory locks is deliberate: after waiting for a
    // concurrent writer we must read its committed result, not an older
    // SERIALIZABLE snapshot.
    const targetLock = entityKind === "campaign" ? `campaign-finance:${targetId}` : `need-payment:${targetId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${targetLock}))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`manual-payment:${externalReferenceFingerprint}`}))`;

    const currentCampaign = entityKind === "campaign"
      ? await tx.campaign.findUnique({
          where: { id: targetId },
          select: { id: true, slug: true, title: true, status: true, lifecycleStatus: true },
        })
      : null;
    const currentNeed = entityKind === "need"
      ? await tx.need.findUnique({
          where: { id: targetId },
          select: { id: true, slug: true, title: true, status: true, metadata: true },
        })
      : null;
    if (!currentCampaign && !currentNeed) return { kind: "missing" as const };

    if (currentCampaign) {
      const allowedLifecycle = new Set(["active", "stop_requested", "paused", "successful", "ended"]);
      const publicReview = currentCampaign.status === ReviewStatus.approved || currentCampaign.status === ReviewStatus.published;
      if (!publicReview || !allowedLifecycle.has(currentCampaign.lifecycleStatus)) return { kind: "unavailable" as const };
    }
    if (currentNeed) {
      const metadata = currentNeed.metadata && typeof currentNeed.metadata === "object" && !Array.isArray(currentNeed.metadata)
        ? currentNeed.metadata as Record<string, unknown>
        : {};
      const publicReview = currentNeed.status === ReviewStatus.approved || currentNeed.status === ReviewStatus.published;
      if (!publicReview || metadata.allowPublic === false) return { kind: "unavailable" as const };
    }

    const existing = await tx.payment.findFirst({
      where: { metadata: { path: ["externalReferenceFingerprint"], equals: externalReferenceFingerprint } },
      select: {
        id: true,
        orderCode: true,
        amount: true,
        method: true,
        mock: true,
        userId: true,
        campaignId: true,
        needId: true,
        status: true,
        metadata: true,
      },
    });
    if (existing) {
      const sameRequest = existing.amount === amount
        && existing.method === method
        && existing.mock === false
        && existing.userId === (user?.id ?? null)
        && existing.campaignId === (currentCampaign?.id ?? null)
        && existing.needId === (currentNeed?.id ?? null);
      if (!sameRequest) return { kind: "reference_conflict" as const };
      const metadata = existing.metadata && typeof existing.metadata === "object" && !Array.isArray(existing.metadata)
        ? existing.metadata as Record<string, unknown>
        : {};
      return {
        kind: "existing" as const,
        payment: existing,
        isNewSupporter: Boolean(metadata.interactionCreatedByPayment),
        entitySlug: currentCampaign?.slug ?? currentNeed!.slug,
        entityName: currentCampaign?.title ?? currentNeed!.title,
      };
    }

    const entitySlug = currentCampaign?.slug ?? currentNeed!.slug;
    const entityName = currentCampaign?.title ?? currentNeed!.title;
    const interactionType = entityKind === "need" ? "willing_to_pay" : "support";
    const existingInteraction = user
      ? await tx.entityInteraction.findUnique({
          where: { userId_entityType_slug_type: { userId: user.id, entityType: entityKind, slug: entitySlug, type: interactionType } },
          select: { id: true },
        })
      : null;
    const orderCode = `RVJ-MANUAL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
    const payment = await tx.payment.create({
      data: {
        orderCode,
        title: `حمایت دستی تأییدشده · ${entityName}`,
        amount,
        currency: CAMPAIGN_CURRENCY,
        status: PaymentStatus.success,
        method,
        mock: false,
        gatewayRef: reference,
        userId: user?.id ?? null,
        campaignId: currentCampaign?.id ?? null,
        needId: currentNeed?.id ?? null,
        metadata: {
          paymentMode: "verified_external_manual",
          payerName: str(p.payerName) || user?.name || null,
          payerPhone: str(p.payerPhone) || user?.phone || null,
          entityKind,
          entitySlug,
          entityName,
          manualBy: ctx.actorEmail ?? "admin",
          approvalId: ctx.approvalId ?? null,
          secondApprovalBypassed: ctx.bypassSecondApproval === true,
          evidenceReference: reference,
          externalReferenceFingerprint,
          note: str(p.note) || null,
          interactionCreatedByPayment: Boolean(user) && !existingInteraction,
        },
        verifiedAt: new Date(),
      },
    });

    let isNewSupporter = false;
    if (user) {
      await tx.entityInteraction.upsert({
        where: { userId_entityType_slug_type: { userId: user.id, entityType: entityKind, slug: entitySlug, type: interactionType } },
        create: { userId: user.id, entityType: entityKind, slug: entitySlug, type: interactionType },
        update: {},
      });
      isNewSupporter = !existingInteraction;
    }

    if (currentCampaign) await reconcileCampaignFinancials(tx, currentCampaign.id);
    else await reconcileNeedFinancials(tx, currentNeed!.slug);

    // Keep the financial write and its immutable audit entry atomic. A retry
    // can therefore safely return the existing payment without producing a
    // duplicate payment or a missing audit event.
    await appendAdminAudit(tx, ctx, {
      actionType: "register_support",
      targetEntity: currentCampaign ? "campaigns" : "needs",
      targetId,
      after: { orderCode, amount, userId: user?.id ?? null, isNewSupporter, reference, approvalId: ctx.approvalId },
      reason: str(p.note) || `ثبت دستیِ حمایت ${faMoney(amount)}`,
    });
    return { kind: "created" as const, payment, isNewSupporter, entitySlug, entityName };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (transactionResult.kind === "missing") return { ok: false, status: 404, error: "هدف پرداخت هنگام ثبت دیگر وجود نداشت." };
  if (transactionResult.kind === "unavailable") return { ok: false, status: 409, error: "وضعیت فعلی این نیاز یا همراهی اجازه ثبت حمایت جدید را نمی‌دهد." };
  if (transactionResult.kind === "reference_conflict") {
    return { ok: false, status: 409, error: "این شماره مرجع قبلاً با مبلغ، کاربر یا مشخصات دیگری ثبت شده است." };
  }

  if (user) {
    await Promise.allSettled([dbCreateNotification({
      userId: user.id,
      type: "payment_success",
      title: "پرداخت موفق شد",
      body: transactionResult.entityName,
      entityType: entityKind,
      entitySlug: transactionResult.entitySlug,
      targetHref: `/payment/success?order=${encodeURIComponent(transactionResult.payment.orderCode)}`,
      dedupeKey: `manual-support:${transactionResult.payment.id}:${user.id}`,
    })]);
  }

  return {
    ok: true,
    message: transactionResult.kind === "existing"
      ? `این حمایت قبلاً با همین مرجع ثبت شده بود؛ رکورد تکراری ساخته نشد.`
      : `حمایت بیرونیِ تأییدشده به مبلغ ${faMoney(amount)} ثبت شد (مرجع ${reference}).`,
    data: {
      orderCode: transactionResult.payment.orderCode,
      amount,
      isNewSupporter: transactionResult.isNewSupporter,
      paymentId: transactionResult.payment.id,
      idempotent: transactionResult.kind === "existing",
    },
  };
}

// ─── ۲) تنظیمِ دستیِ اعتبار کاربر ─────────────────────────────────────────────
async function adjustCredit(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const userId = str(p.userId);
  if (!userId) return { ok: false, status: 400, error: "شناسهٔ کاربر لازم است." };
  const magnitude = Math.abs(toNumber(p.amount));
  if (magnitude <= 0) return { ok: false, status: 400, error: "مبلغ باید بزرگ‌تر از صفر باشد." };
  const requestedDelta = str(p.direction) === "decrease" ? -magnitude : magnitude;

  // به‌روزرسانی اعتبار باید اتمیک باشد تا افزایش اعتبار هم‌زمان (مثلاً جایزه معرف)
  // با مقداردهی دستی ادمین overwrite نشود. قفل ردیف PostgreSQL همه نویسنده‌ها را هماهنگ می‌کند.
  const rows = await prisma.$transaction(async (tx) => tx.$queryRaw<Array<{ before: number; after: number }>>`
    WITH locked_user AS (
      SELECT "id", "credit"
      FROM "users"
      WHERE "id" = ${userId}
      FOR UPDATE
    )
    UPDATE "users" AS target
    SET
      "credit" = GREATEST(0, locked_user."credit" + ${requestedDelta}),
      "updatedAt" = NOW()
    FROM locked_user
    WHERE target."id" = locked_user."id"
    RETURNING locked_user."credit" AS "before", target."credit" AS "after"
  `, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  const changed = rows[0];
  if (!changed) return { ok: false, status: 404, error: "کاربر پیدا نشد." };
  const before = Number(changed.before) || 0;
  const after = Number(changed.after) || 0;
  const appliedDelta = after - before;

  await dbCreateNotification({
    userId,
    type: "credit",
    title: appliedDelta >= 0 ? "اعتبار به حساب شما اضافه شد" : "تغییر در اعتبار حساب",
    body: `اعتبار شما از ${faMoney(before)} به ${faMoney(after)} تغییر کرد.${str(p.reason) ? ` دلیل: ${str(p.reason)}` : ""}`,
    dedupeKey: ctx.approvalId ? `credit-adjustment:${ctx.approvalId}` : undefined,
  });

  await writeAudit(ctx, {
    actionType: "adjust_credit",
    targetEntity: "users",
    targetId: userId,
    before: { credit: before },
    after: { credit: after, requestedDelta, appliedDelta },
    reason: str(p.reason) || "تنظیم دستیِ اعتبار",
  });

  return {
    ok: true,
    message: `اعتبار از ${faMoney(before)} به ${faMoney(after)} تغییر کرد.`,
    data: { userId, credit: after, before, after, delta: appliedDelta },
  };
}

// ─── ۳) ویرایشِ پروفایلِ کاربر (به‌نمایندگی) ──────────────────────────────────
async function updateUserProfile(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const userId = str(p.userId);
  if (!userId) return { ok: false, status: 400, error: "شناسهٔ کاربر لازم است." };
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true, email: true, city: true, bio: true } });
  if (!current) return { ok: false, status: 404, error: "کاربر پیدا نشد." };

  const data: Prisma.UserUpdateInput = {};
  if (p.name !== undefined) data.name = str(p.name) || null;
  if (p.username !== undefined) data.username = str(p.username).toLowerCase() || null;
  const nextEmail = p.email !== undefined ? (str(p.email).toLowerCase() || null) : undefined;
  if (nextEmail !== undefined) {
    data.email = nextEmail;
    if (nextEmail !== (current.email ?? null)) data.emailVerifiedAt = null;
  }
  if (p.city !== undefined) data.city = str(p.city) || null;
  if (p.bio !== undefined) data.bio = str(p.bio) || null;
  if (Object.keys(data).length === 0) return { ok: false, status: 400, error: "هیچ تغییری وارد نشده است." };

  if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    return { ok: false, status: 400, error: "ایمیل معتبر نیست." };
  }

  try {
    await prisma.user.update({ where: { id: userId }, data });
  } catch (err) {
    const target = (err as { meta?: { target?: string[] | string } })?.meta?.target;
    const t = Array.isArray(target) ? target.join(",") : String(target ?? "");
    if (t.includes("email")) return { ok: false, status: 409, error: "این ایمیل قبلاً ثبت شده است." };
    if (t.includes("username")) return { ok: false, status: 409, error: "این نام کاربری قبلاً گرفته شده است." };
    return { ok: false, status: 400, error: "ذخیرهٔ پروفایل ناموفق بود." };
  }

  await writeAudit(ctx, {
    actionType: "update_profile",
    targetEntity: "users",
    targetId: userId,
    before: current,
    after: data,
    reason: str(p.reason) || "ویرایش پروفایل توسط ادمین",
  });

  return { ok: true, message: "پروفایل کاربر به‌روزرسانی شد." };
}

// ─── ۴) ارسالِ اعلان/پیامِ مستقیم به کاربر ────────────────────────────────────
async function sendNotification(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const userId = str(p.userId);
  const title = str(p.title);
  if (!userId) return { ok: false, status: 400, error: "شناسهٔ کاربر لازم است." };
  if (!title) return { ok: false, status: 400, error: "عنوان پیام لازم است." };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) return { ok: false, status: 404, error: "کاربر پیدا نشد." };

  await dbCreateNotification({
    userId,
    type: str(p.type) || "admin",
    actorName: "پشتیبانی رواج",
    title,
    body: str(p.body) || null,
  });

  await writeAudit(ctx, {
    actionType: "send_notification",
    targetEntity: "users",
    targetId: userId,
    after: { title, body: str(p.body) || null },
    reason: "ارسال اعلان توسط ادمین",
  });

  return { ok: true, message: "اعلان برای کاربر ارسال شد (در زنگولهٔ داشبوردش دیده می‌شود)." };
}

// ─── ۵) تأیید بازپرداختی که واقعاً بیرون از شبیه‌ساز انجام شده است ───────────
async function confirmExternalRefund(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const paymentId = str(p.paymentId);
  const reference = str(p.reference);
  const reason = str(p.reason);
  if (!paymentId) return { ok: false, status: 400, error: "شناسه پرداخت لازم است." };
  if (!ctx.approvalId && !ctx.bypassSecondApproval) return { ok: false, status: 409, error: "ثبت بازپرداخت واقعی فقط پس از تأیید ادمین دوم مجاز است." };
  if (str(p.confirmedExternalRefund) !== "yes") return { ok: false, status: 400, error: "تأیید انجام بازپرداخت بیرونی الزامی است." };
  if (reference.length < 6) return { ok: false, status: 400, error: "شماره مرجع بازپرداخت بیرونی معتبر نیست." };
  if (reason.length < 3) return { ok: false, status: 400, error: "دلیل بازپرداخت را ثبت کن." };

  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`payment-refund:${paymentId}`}))`;
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      select: {
        id: true,
        orderCode: true,
        status: true,
        mock: true,
        userId: true,
        amount: true,
        campaignId: true,
        needId: true,
        metadata: true,
      },
    });
    if (!payment) return { kind: "missing" as const };
    if (payment.mock) return { kind: "mock" as const };
    const metadata = payment.metadata && typeof payment.metadata === "object" && !Array.isArray(payment.metadata)
      ? payment.metadata as Record<string, unknown>
      : {};
    if (payment.status === PaymentStatus.refunded) {
      if (metadata.externalRefundReference === reference) return { kind: "existing" as const, payment };
      return { kind: "refund_conflict" as const };
    }
    if (payment.status !== PaymentStatus.success) return { kind: "invalid_status" as const };

    await refundPaymentAndReconcile(tx, paymentId, { reason, allowExternal: true, externalReference: reference });
    await appendAdminAudit(tx, ctx, {
      actionType: "confirm_external_refund",
      targetEntity: "payments",
      targetId: paymentId,
      before: { status: payment.status, mock: payment.mock },
      after: { status: PaymentStatus.refunded, reference, approvalId: ctx.approvalId ?? null, secondApprovalBypassed: ctx.bypassSecondApproval === true },
      reason,
    });
    return { kind: "refunded" as const, payment };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (outcome.kind === "missing") return { ok: false, status: 404, error: "پرداخت پیدا نشد." };
  if (outcome.kind === "mock") return { ok: false, status: 409, error: "برای پرداخت آزمایشی از عملیات Refund معمولی استفاده کن." };
  if (outcome.kind === "invalid_status") return { ok: false, status: 409, error: "فقط پرداخت موفق قابل بازپرداخت است." };
  if (outcome.kind === "refund_conflict") return { ok: false, status: 409, error: "این پرداخت قبلاً با شماره مرجع دیگری بازپرداخت شده است." };

  if (outcome.payment.userId) {
    await Promise.allSettled([dbCreateNotification({
      userId: outcome.payment.userId,
      type: "payment_refunded",
      title: "بازپرداخت ثبت شد",
      body: `بازپرداخت ${faMoney(outcome.payment.amount)} با مرجع ${reference} ثبت شد.`,
      targetHref: `/payment/receipt?order=${encodeURIComponent(outcome.payment.orderCode)}`,
      dedupeKey: `external-refund:${outcome.payment.id}:${reference}`,
    })]);
  }
  return {
    ok: true,
    message: outcome.kind === "existing"
      ? "این بازپرداخت قبلاً با همین مرجع ثبت شده بود؛ رکورد تکراری ساخته نشد."
      : `بازپرداخت ${faMoney(outcome.payment.amount)} با مرجع ${reference} ثبت و اثر مالی بازسازی شد.`,
    data: { paymentId: outcome.payment.id, idempotent: outcome.kind === "existing" },
  };
}

// ─── رجیستریِ عملیات ──────────────────────────────────────────────────────────
const OPERATIONS: Record<string, (p: Payload, ctx: OperationContext) => Promise<OperationResult>> = {
  registerSupport,
  adjustCredit,
  updateUserProfile,
  sendNotification,
  confirmExternalRefund,
};

export async function runOperation(op: string, payload: Payload, ctx: OperationContext): Promise<OperationResult> {
  const handler = OPERATIONS[op];
  if (!handler) return { ok: false, status: 404, error: `عملیاتِ «${op}» تعریف نشده است.` };
  try {
    return await handler(payload ?? {}, ctx);
  } catch (err) {
    console.error(`[admin op:${op}]`, err);
    return { ok: false, status: 500, error: "اجرای عملیات با خطای داخلی مواجه شد." };
  }
}

export const operationKeys = Object.keys(OPERATIONS);
