import { ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED, notificationEventDefinition, PRODUCT_DRAFT_PUBLICATION_REQUESTED, type NotificationRecipientType } from "@/lib/notifications/catalog";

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

  if (eventType === ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED) {
    return {
      title: `مالک ${title} اجازهٔ انتشار داد`,
      body: "مالک اجازهٔ انتشار نسخهٔ بررسی‌شده را ثبت کرد. برای دیدن وضعیت پیش‌نویس و انتشار آن وارد پنل مدیریت شو.",
      ctaLabel: "بازکردن محصول در پنل مدیریت",
      targetHref,
      pushTitle: "مالک محصول اجازهٔ انتشار داد",
      pushBody: "وضعیت پیش‌نویس در پنل مدیریت قابل بررسی است.",
    };
  }

  if (eventType === PRODUCT_DRAFT_PUBLICATION_REQUESTED) {
    return {
      title: `${title} را در رواج منتشر کنیم؟`,
      body: `سلام،\n\nبرای ${title} یک صفحه در رواج آماده است. با انتشارش، کسانی که دنبال ابزارهای تازه‌اند می‌توانند محصولت را پیدا کنند، با آن آشنا شوند و از همان صفحه به آن سر بزنند. تو هم می‌توانی لینک صفحه را برای معرفی محصولت به اشتراک بگذاری.\n\nپیش‌نویس معرفی را ببین. اگر از آن راضی بودی، اجازه بده همین نسخه را منتشر کنیم.`,
      ctaLabel: "دیدن پیش‌نویس و ثبت پاسخ",
      targetHref,
      pushTitle: "درخواست اجازهٔ انتشار",
      pushBody: "پاسخت را در حساب رواج ثبت کن.",
    };
  }

  if (eventType === "content.product.published") {
    return {
      title: `${title} در رواج منتشر شد`,
      body: "سلام،\n\nتبریک! صفحهٔ محصولت حالا برای همه قابل دیدن است. می‌توانی از دکمهٔ زیر صفحه را باز کنی و لینک آن را با دیگران به اشتراک بگذاری.",
      ctaLabel: "دیدن صفحهٔ محصول",
      targetHref,
      pushTitle: "محصولت در رواج منتشر شد",
      pushBody: "صفحهٔ محصولت حالا برای همه قابل دیدن است.",
    };
  }

  if (eventType.startsWith("identity.creator.review.") || eventType.startsWith("identity.settlement.review.")) {
    const kind = eventType.startsWith("identity.creator.") ? "احراز سازنده" : "حساب تسویه";
    const status = eventType.endsWith(".review.approved") ? "تأیید شد"
      : eventType.endsWith(".review.needs_changes") ? "به اصلاح نیاز دارد" : "تأیید نشد";
    return {
      title: `${kind} ${status}`,
      body: publicReason ? `نتیجه بررسی: ${publicReason}` :
        eventType.endsWith(".review.approved") ? `درخواست ${kind} تأیید شد.` : `نتیجه بررسی درخواست ${kind} در حساب شما ثبت شد.`,
      ctaLabel: "مشاهده نتیجه بررسی",
      targetHref,
      pushTitle: `وضعیت ${kind} تغییر کرد`,
      pushBody: "برای دیدن نتیجه و اقدام بعدی وارد رواج شو.",
    };
  }
  if (eventType.endsWith(".review.approved")) {
    return {
      title: `${title} تأیید شد`,
      body: "بررسی تمام شد. وضعیت انتشار و جزئیات بعدی را در صفحه همان محتوا ببین.",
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
    const keepPublished = text(payload.correctionMode) === "keep_published";
    return {
      title: keepPublished ? `درخواست اصلاح ${title} ثبت شد` : `برای ادامه بررسی ${title} چند اصلاح لازم است`,
      body: keepPublished
        ? publicReason
          ? `صفحه محصولت همچنان در رواج منتشر است. لطفاً این مورد را اصلاح کن: ${publicReason}`
          : "صفحه محصولت همچنان در رواج منتشر است. لطفاً اصلاحات درخواستی را انجام بده."
        : publicReason
          ? `برای ادامه بررسی این موارد را اصلاح کن: ${publicReason}`
          : "برای ادامه بررسی چند مورد نیاز به اصلاح دارد. جزئیات را در صفحه همان محتوا ببین.",
      ctaLabel: keepPublished ? "ویرایش محصول" : "بررسی و اصلاح",
      targetHref,
      pushTitle: keepPublished ? "برای محصول منتشرشده اصلاح ثبت شد" : "برای ادامه بررسی، اصلاح لازم است",
      pushBody: keepPublished ? "محصول همچنان در رواج قابل مشاهده است. جزئیات اصلاح را ببین." : "جزئیات اصلاح را داخل رواج ببین.",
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
  if (eventType.startsWith("admin.content.") && eventType.endsWith(".edited")) {
    const contentLabel = eventType.includes(".product.") ? "محصول" : eventType.includes(".need.") ? "نیاز" : "همراهی";
    const changedCount = typeof payload.changedFieldCount === "number" && Number.isFinite(payload.changedFieldCount)
      ? Math.max(0, Math.trunc(payload.changedFieldCount))
      : 0;
    return {
      title: `درخواست ویرایش ${contentLabel}: ${title}`,
      body: `سازنده اطلاعات ${contentLabel} را ویرایش کرده و درخواست بررسی جدید ثبت شده است.${changedCount ? ` تعداد فیلدهای ارسال‌شده: ${changedCount.toLocaleString("fa-IR")}.` : ""} برای مشاهده تفاوت‌ها و تأیید یا رد تغییرات، وارد پنل مدیریت رواج شوید.`,
      ctaLabel: "بررسی درخواست ویرایش",
      targetHref,
      pushTitle: `ویرایش ${contentLabel} در انتظار بررسی`,
      pushBody: "یک درخواست ویرایش جدید برای بررسی ثبت شده است.",
    };
  }
  if (eventType.includes(".submitted")) {
    const entityLabel = eventType.includes(".product.") ? "محصول" : eventType.includes(".need.") ? "نیاز" : "همراهی";
    return recipientType === "ADMIN"
      ? {
          title: `${entityLabel} جدید آماده بررسی است: ${title}`,
          body: "یک مورد تازه برای بررسی ثبت شده است. جزئیات و اطلاعات ثبت‌کننده در پنل مدیریت آماده است.",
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
  if (eventType === "account.login.new") {
    const loginDetail = text(payload.notificationBody);
    return {
      title: "ورود جدید به حساب رواج",
      body: loginDetail || "یک ورود موفق جدید به حساب رواج ثبت شد. اگر خودت وارد نشده‌ای، نشست‌های فعال را بررسی کن.",
      ctaLabel: "بررسی ورودهای حساب",
      targetHref,
      pushTitle: "ورود جدید به حساب رواج",
      pushBody: "ورود موفق جدیدی به حساب شما ثبت شده است.",
    };
  }
  if (eventType === "account.security.changed") {
    return { title: "تنظیمات امنیتی حساب تغییر کرد", body: "یک تغییر امنیتی در حساب ثبت شده است. اگر این تغییر را انجام ندادی، امنیت حسابت را بررسی کن.", ctaLabel: "بررسی امنیت حساب", targetHref, pushTitle: "تغییر امنیتی در حساب", pushBody: "برای بررسی جزئیات وارد رواج شو." };
  }
  if (eventType === "payment.action_required") {
    return { title: "پرداخت نیازمند بررسی است", body: "وضعیت پرداخت قطعی نشده یا به اقدام نیاز دارد. جزئیات همان سفارش را بررسی کن.", ctaLabel: "بررسی پرداخت", targetHref, pushTitle: "پرداخت نیازمند بررسی", pushBody: "برای دیدن وضعیت سفارش وارد رواج شو." };
  }
  if (eventType === "reward.ready") {
    return { title: `${title} آماده است`, body: "وضعیت پاداش همراهی تغییر کرده است. جزئیات دریافت را داخل رواج ببین.", ctaLabel: "مشاهده پاداش", targetHref, pushTitle: "پاداش همراهی آماده است", pushBody: "جزئیات دریافت را داخل رواج ببین." };
  }
  if (eventType === "reward.shipped") {
    return { title: `${title} ارسال یا تحویل شد`, body: "وضعیت تحویل پاداش همراهی به‌روزرسانی شده است.", ctaLabel: "پیگیری پاداش", targetHref, pushTitle: "وضعیت پاداش تغییر کرد", pushBody: "برای پیگیری وارد رواج شو." };
  }
  if (eventType === "identity.access.changed") {
    return { title: "دسترسی هویت شما تغییر کرد", body: `دسترسی مرتبط با ${title} به‌روزرسانی شده است. سطح دسترسی فعلی را داخل حساب بررسی کن.`, ctaLabel: "بررسی دسترسی", targetHref, pushTitle: "دسترسی شما تغییر کرد", pushBody: "برای بررسی جزئیات وارد رواج شو." };
  }
  if (eventType === "subscription.plus.started") {
    return { title: "رواج پلاس فعال شد", body: "دوره جدید رواج پلاس ثبت شده است. تاریخ دوره و امکانات فعال را در حساب ببین.", ctaLabel: "مشاهده پلاس", targetHref, pushTitle: "رواج پلاس فعال شد", pushBody: "جزئیات دوره را داخل رواج ببین." };
  }
  if (eventType === "subscription.plus.ending_soon") {
    return { title: "پایان رواج پلاس نزدیک است", body: "دوره فعلی رواج پلاس به پایان نزدیک شده است. تاریخ دقیق را در حساب بررسی کن.", ctaLabel: "مشاهده اشتراک", targetHref, pushTitle: "پایان رواج پلاس نزدیک است", pushBody: "تاریخ پایان را داخل حساب ببین." };
  }
  if (eventType === "subscription.plus.ended") {
    return { title: "دوره رواج پلاس پایان یافت", body: "دوره قبلی به پایان رسیده و وضعیت جدید حساب ثبت شده است.", ctaLabel: "مشاهده حساب", targetHref, pushTitle: "رواج پلاس پایان یافت", pushBody: "وضعیت جدید حساب را داخل رواج ببین." };
  }
  if (eventType === "admin.support.needs_attention") {
    return { title: `پشتیبانی نیازمند رسیدگی: ${title}`, body: "یک تیکت یا پیام تازه از کاربر نیازمند بررسی است.", ctaLabel: "بررسی پشتیبانی", targetHref, pushTitle: "پشتیبانی نیازمند رسیدگی", pushBody: "یک پیام تازه در صف پشتیبانی است." };
  }
  if (eventType === "admin.finance.review_required") {
    return { title: `بررسی مالی لازم است: ${title}`, body: "یک عملیات مالی یا درخواست توقف به تصمیم مدیر مالی نیاز دارد.", ctaLabel: "بررسی عملیات مالی", targetHref, pushTitle: "بررسی مالی لازم است", pushBody: "یک مورد تازه برای بررسی مالی ثبت شده است." };
  }
  if (eventType === "admin.delivery.degraded") {
    return { title: "اختلال پایدار در ارسال اعلان", body: "یک delivery پس از تلاش‌های مجاز به نتیجه نرسیده است. گزارش امن ارسال را بررسی کن.", ctaLabel: "مشاهده گزارش ارسال", targetHref, pushTitle: "اختلال ارسال اعلان", pushBody: "یک خطای پایدار در ارسال ثبت شده است." };
  }
  if (eventType === "admin.user.registered") {
    return { title: "ثبت‌نام جدید در رواج", body: "یک حساب تازه ساخته شده است. جزئیات مجاز را در پنل مدیریت ببین.", ctaLabel: "مشاهده کاربر", targetHref, pushTitle: "ثبت‌نام جدید", pushBody: "یک حساب تازه در رواج ساخته شده است." };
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
