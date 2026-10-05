import { notificationEventDefinition, type NotificationRecipientType } from "@/lib/notifications/catalog";

type Payload = Record<string, unknown>;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function quotedTitle(payload: Payload) {
  const title = text(payload.title) || text(payload.entityTitle) || "محتوای شما";
  return `«${title}»`;
}

export type NotificationCopy = {
  title: string;
  body: string;
  ctaLabel: string;
  targetHref: string;
  pushTitle: string;
  pushBody: string;
};

export function buildNotificationCopy(
  eventType: string,
  payload: Payload,
  recipientType: NotificationRecipientType,
): NotificationCopy {
  const title = quotedTitle(payload);
  const publicReason = text(payload.publicReason) || text(payload.publicReasons);
  const targetHref = text(payload.targetHref) || (recipientType === "ADMIN" ? "/admin" : "/me");
  const definition = notificationEventDefinition(eventType);

  if (eventType.endsWith(".review.approved")) {
    return {
      title: `${title} تأیید شد`,
      body: "بررسی تمام شد و محتوا تأیید شده است. وضعیت انتشار و جزئیات بعدی را از صفحه همان محتوا ببین.",
      ctaLabel: "مشاهده وضعیت",
      targetHref,
      pushTitle: "وضعیت محتوای شما تغییر کرد",
      pushBody: "بررسی محتوا تمام شده است؛ برای دیدن نتیجه وارد رواج شو.",
    };
  }
  if (eventType.endsWith(".published")) {
    return {
      title: `${title} منتشر شد`,
      body: "نسخه عمومی محتوا منتشر شده و حالا از مسیر مربوط در رواج قابل مشاهده است.",
      ctaLabel: "مشاهده در رواج",
      targetHref,
      pushTitle: "محتوای شما منتشر شد",
      pushBody: "برای دیدن نسخه منتشرشده وارد رواج شو.",
    };
  }
  if (eventType.endsWith(".review.needs_changes")) {
    return {
      title: `برای ادامه بررسی ${title} چند اصلاح لازم است`,
      body: publicReason
        ? `برای ادامه بررسی، این موارد را اصلاح کن: ${publicReason}`
        : "برای ادامه بررسی چند مورد نیاز به اصلاح دارد. جزئیات را از صفحه همان محتوا ببین.",
      ctaLabel: "بررسی و اصلاح",
      targetHref,
      pushTitle: "برای ادامه بررسی، اصلاح لازم است",
      pushBody: "جزئیات اصلاح را داخل رواج ببین.",
    };
  }
  if (eventType.endsWith(".review.rejected")) {
    return {
      title: `بررسی ${title} به تأیید نرسید`,
      body: publicReason
        ? `دلیل قابل نمایش: ${publicReason}`
        : "نتیجه بررسی ثبت شده است. مسیر پیگیری یا اقدام بعدی را داخل رواج ببین.",
      ctaLabel: "دیدن نتیجه بررسی",
      targetHref,
      pushTitle: "نتیجه بررسی آماده است",
      pushBody: "برای دیدن نتیجه و اقدام بعدی وارد رواج شو.",
    };
  }
  if (eventType.includes(".submitted")) {
    const entityLabel = eventType.includes(".product.") ? "محصول" : eventType.includes(".need.") ? "نیاز" : "همراهی";
    return recipientType === "ADMIN"
      ? {
          title: `${entityLabel} جدید آماده بررسی است: ${title}`,
          body: "اطلاعات ثبت‌کننده و وضعیت پرونده در پنل مدیریت آماده بررسی است.",
          ctaLabel: "بررسی در پنل مدیریت",
          targetHref,
          pushTitle: `${entityLabel} جدید آماده بررسی است`,
          pushBody: "یک مورد تازه در صف بررسی رواج قرار گرفته است.",
        }
      : {
          title: `${title} برای بررسی ثبت شد`,
          body: "درخواست بررسی ثبت شده است. نتیجه نهایی را بعد از تصمیم بررسی در همین بخش می‌بینی.",
          ctaLabel: "مشاهده وضعیت",
          targetHref,
          pushTitle: "درخواست بررسی ثبت شد",
          pushBody: "وضعیت بررسی را می‌توانی داخل رواج دنبال کنی.",
        };
  }
  if (eventType === "payment.succeeded") {
    return { title: "پرداخت با موفقیت ثبت شد", body: "جزئیات پرداخت و رسید را از بخش پرداخت‌های حساب ببین.", ctaLabel: "مشاهده رسید", targetHref, pushTitle: "وضعیت پرداخت به‌روزرسانی شد", pushBody: "جزئیات را داخل رواج ببین." };
  }
  if (eventType === "payment.refunded") {
    return { title: "نتیجه بازپرداخت ثبت شد", body: "وضعیت نهایی بازپرداخت و جزئیات مرتبط در حساب شما ثبت شده است.", ctaLabel: "مشاهده جزئیات", targetHref, pushTitle: "وضعیت بازپرداخت تغییر کرد", pushBody: "جزئیات را داخل رواج ببین." };
  }
  if (eventType === "support.reply") {
    return { title: "پشتیبانی رواج پاسخ داده است", body: "پاسخ جدید برای درخواست پشتیبانی شما ثبت شده است.", ctaLabel: "مشاهده تیکت", targetHref, pushTitle: "پاسخ جدید پشتیبانی", pushBody: "برای خواندن پاسخ وارد رواج شو." };
  }
  if (eventType === "account.security.changed") {
    return { title: "تنظیمات امنیتی حساب تغییر کرد", body: "یک تغییر امنیتی در حساب ثبت شده است. اگر این تغییر را انجام ندادی، امنیت حسابت را بررسی کن.", ctaLabel: "بررسی امنیت حساب", targetHref, pushTitle: "تغییر امنیتی در حساب", pushBody: "برای بررسی جزئیات وارد رواج شو." };
  }
  if (eventType === "admin.user.registered") {
    return { title: "ثبت‌نام جدید در رواج", body: "یک حساب جدید با موفقیت ثبت شده است. جزئیات مجاز از پنل مدیریت قابل مشاهده است.", ctaLabel: "مشاهده کاربر", targetHref, pushTitle: "ثبت‌نام جدید", pushBody: "یک حساب جدید در رواج ثبت شده است." };
  }

  return {
    title: text(payload.notificationTitle) || definition.label,
    body: text(payload.notificationBody) || "یک تغییر تازه در رواج ثبت شده است. برای دیدن جزئیات وارد حساب شو.",
    ctaLabel: "مشاهده در رواج",
    targetHref,
    pushTitle: "اعلان جدید رواج",
    pushBody: "یک تغییر تازه ثبت شده است؛ برای دیدن جزئیات وارد رواج شو.",
  };
}
