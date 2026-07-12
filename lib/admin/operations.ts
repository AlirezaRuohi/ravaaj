import crypto from "crypto";
import { PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { CAMPAIGN_CURRENCY } from "@/lib/campaign-finance";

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

export type OperationContext = { actorEmail?: string; actorAdminId?: string };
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
  const last = await prisma.adminAuditLog.findFirst({ orderBy: { createdAt: "desc" } });
  const previousHash = last?.hash ?? "GENESIS";
  const hash = crypto
    .createHash("sha256")
    .update(`${previousHash}|${a.targetEntity}|${a.targetId}|${a.actionType}|${Date.now()}`)
    .digest("hex");
  return prisma.adminAuditLog.create({
    data: {
      actorAdminId: ctx.actorAdminId ?? null,
      actorEmail: ctx.actorEmail ?? null,
      actionType: a.actionType,
      targetEntity: a.targetEntity,
      targetId: a.targetId,
      beforeValue: (a.before ?? {}) as object,
      afterValue: (a.after ?? {}) as object,
      reason: a.reason ?? null,
      ipAddress: "127.0.0.1",
      userAgent: "admin-panel",
      previousHash,
      hash,
    },
  });
}

const PAYMENT_METHODS = new Set<string>(Object.values(PaymentMethod));

// ─── ۱) ثبت دستیِ حمایت (سناریوی اصلی) ───────────────────────────────────────
// کاربر پرداخت کرده ولی حمایتش ثبت نشده → ادمین دستی ثبتش می‌کند: یک Payment موفق
// می‌سازد، حمایت کاربر را روی کمپین/نیاز ثبت می‌کند و پیشرفت مالی را افزایش می‌دهد.
async function registerSupport(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const amount = toNumber(p.amount);
  if (amount <= 0) return { ok: false, status: 400, error: "مبلغ حمایت باید بزرگ‌تر از صفر باشد." };

  // هدف: کمپین یا نیاز (با id یا slug)
  const campaign = p.campaignId
    ? await prisma.campaign.findUnique({ where: { id: str(p.campaignId) } })
    : p.campaignSlug
      ? await prisma.campaign.findUnique({ where: { slug: str(p.campaignSlug) } })
      : null;
  const need = !campaign && p.needId
    ? await prisma.need.findUnique({ where: { id: str(p.needId) } })
    : !campaign && p.needSlug
      ? await prisma.need.findUnique({ where: { slug: str(p.needSlug) } })
      : null;
  if (!campaign && !need) return { ok: false, status: 404, error: "کمپین یا نیازِ هدف پیدا نشد (id یا slug را بررسی کن)." };

  // کاربرِ حمایت‌کننده (اختیاری — می‌تواند ناشناس/مهمان باشد)
  const user = p.userId
    ? await prisma.user.findUnique({ where: { id: str(p.userId) }, select: { id: true, name: true, phone: true } })
    : null;
  if (p.userId && !user) return { ok: false, status: 404, error: "کاربرِ موردنظر پیدا نشد." };

  const entityKind: "campaign" | "need" = campaign ? "campaign" : "need";
  const entitySlug = campaign ? campaign.slug : need!.slug;
  const entityName = campaign ? campaign.title : need!.title;
  const method: PaymentMethod = PAYMENT_METHODS.has(str(p.method)) ? (str(p.method) as PaymentMethod) : PaymentMethod.manual_card_to_card;

  const orderCode = `RVJ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
  const payment = await prisma.payment.create({
    data: {
      orderCode,
      title: `حمایت دستی · ${entityName}`,
      amount,
      currency: CAMPAIGN_CURRENCY,
      status: PaymentStatus.success,
      method,
      mock: true,
      gatewayRef: `MANUAL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      userId: user?.id ?? null,
      campaignId: campaign?.id ?? null,
      metadata: {
        payerName: str(p.payerName) || user?.name || null,
        payerPhone: str(p.payerPhone) || user?.phone || null,
        entityKind,
        entitySlug,
        entityName,
        manualBy: ctx.actorEmail ?? "admin",
        note: str(p.note) || null,
      },
      verifiedAt: new Date(),
    },
  });

  // ثبت حمایتِ کاربر (همان رفتارِ مسیر واقعیِ پرداخت) + افزایش پیشرفت
  let isNewSupporter = true;
  if (user) {
    const existing = await prisma.entityInteraction.findFirst({
      where: { userId: user.id, entityType: entityKind, slug: entitySlug, type: "support" },
    });
    isNewSupporter = !existing;
    if (isNewSupporter) {
      await prisma.entityInteraction.create({ data: { userId: user.id, entityType: entityKind, slug: entitySlug, type: "support" } });
    }
  }
  if (campaign) {
    await prisma.campaign
      .update({ where: { id: campaign.id }, data: { currentAmount: { increment: amount }, ...(isNewSupporter ? { supporterCount: { increment: 1 } } : {}) } })
      .catch(() => {});
  } else if (need) {
    await prisma.need
      .update({ where: { id: need.id }, data: { collectedAmount: { increment: amount }, ...(isNewSupporter ? { willingToPayCount: { increment: 1 }, wantsCount: { increment: 1 } } : {}) } })
      .catch(() => {});
  }

  if (user) {
    await dbCreateNotification({
      userId: user.id,
      type: "payment_success",
      title: "پرداخت موفق شد",
      body: entityName,
      entityType: entityKind,
      entitySlug,
      targetHref: `/payment/success?order=${encodeURIComponent(orderCode)}`,
    });
  }

  await writeAudit(ctx, {
    actionType: "register_support",
    targetEntity: campaign ? "campaigns" : "needs",
    targetId: campaign?.id ?? need!.id,
    after: { orderCode, amount, userId: user?.id ?? null, isNewSupporter },
    reason: str(p.note) || `ثبت دستیِ حمایت ${faMoney(amount)}`,
  });

  return {
    ok: true,
    message: `حمایت ${faMoney(amount)} ثبت شد (سفارش ${orderCode}). ${campaign ? "پیشرفت کمپین" : "مبلغ جمع‌آوری‌شدهٔ نیاز"} به‌روزرسانی شد.`,
    data: { orderCode, amount, isNewSupporter, paymentId: payment.id },
  };
}

// ─── ۲) تنظیمِ دستیِ اعتبار کاربر ─────────────────────────────────────────────
async function adjustCredit(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const userId = str(p.userId);
  if (!userId) return { ok: false, status: 400, error: "شناسهٔ کاربر لازم است." };
  const magnitude = Math.abs(toNumber(p.amount));
  if (magnitude <= 0) return { ok: false, status: 400, error: "مبلغ باید بزرگ‌تر از صفر باشد." };
  const delta = str(p.direction) === "decrease" ? -magnitude : magnitude;

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { credit: true } });
  if (!user) return { ok: false, status: 404, error: "کاربر پیدا نشد." };
  const before = user.credit;
  const after = Math.max(0, before + delta);
  await prisma.user.update({ where: { id: userId }, data: { credit: after } });

  await dbCreateNotification({
    userId,
    type: "credit",
    title: delta >= 0 ? "اعتبار به حساب شما اضافه شد" : "تغییر در اعتبار حساب",
    body: `اعتبار شما از ${faMoney(before)} به ${faMoney(after)} تغییر کرد.${str(p.reason) ? ` دلیل: ${str(p.reason)}` : ""}`,
  });

  await writeAudit(ctx, {
    actionType: "adjust_credit",
    targetEntity: "users",
    targetId: userId,
    before: { credit: before },
    after: { credit: after, delta },
    reason: str(p.reason) || "تنظیم دستیِ اعتبار",
  });

  return { ok: true, message: `اعتبار از ${faMoney(before)} به ${faMoney(after)} تغییر کرد.`, data: { before, after, delta } };
}

// ─── ۳) ویرایشِ پروفایلِ کاربر (به‌نمایندگی) ──────────────────────────────────
async function updateUserProfile(p: Payload, ctx: OperationContext): Promise<OperationResult> {
  const userId = str(p.userId);
  if (!userId) return { ok: false, status: 400, error: "شناسهٔ کاربر لازم است." };
  const current = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true, email: true, city: true, bio: true } });
  if (!current) return { ok: false, status: 404, error: "کاربر پیدا نشد." };

  const data: Record<string, string | null> = {};
  if (p.name !== undefined) data.name = str(p.name) || null;
  if (p.username !== undefined) data.username = str(p.username).toLowerCase() || null;
  if (p.email !== undefined) data.email = str(p.email).toLowerCase() || null;
  if (p.city !== undefined) data.city = str(p.city) || null;
  if (p.bio !== undefined) data.bio = str(p.bio) || null;
  if (Object.keys(data).length === 0) return { ok: false, status: 400, error: "هیچ تغییری وارد نشده است." };

  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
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

// ─── رجیستریِ عملیات ──────────────────────────────────────────────────────────
const OPERATIONS: Record<string, (p: Payload, ctx: OperationContext) => Promise<OperationResult>> = {
  registerSupport,
  adjustCredit,
  updateUserProfile,
  sendNotification,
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
