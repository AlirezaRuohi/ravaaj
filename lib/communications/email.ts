import { isContactEmailEnabled } from "@/lib/config/email-features";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getRavaajSupportEmailAddress, normalizeRavaajEmailAddress, normalizeRavaajEmailSender } from "@/lib/communications/email-domain";
type ContactNotification = {
  trackingId: string;
  name: string;
  contact: string;
  subject: string;
  message: string;
  idempotencyKey?: string;
  timeoutMs?: number;
};

export async function sendContactNotification(data: ContactNotification) {
  if (!isContactEmailEnabled()) return { sent: false as const, reason: "not-configured" as const };
  const apiKey = process.env.RESEND_API_KEY!.trim();
  const to = normalizeRavaajEmailAddress(process.env.CONTACT_NOTIFICATION_TO!.trim());

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...(data.idempotencyKey ? { "Idempotency-Key": data.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: normalizeRavaajEmailSender(process.env.EMAIL_OTP_FROM?.trim() || "رواج <login@ravaaj.ir>"),
      to: [to],
      subject: `[${data.trackingId}] پیام جدید تماس با رواج`,
      text: `نام: ${data.name}\nراه ارتباطی: ${data.contact}\nموضوع: ${data.subject}\n\n${data.message}`,
      reply_to: data.contact.includes("@") ? data.contact : getRavaajSupportEmailAddress(),
    }),
    signal: AbortSignal.timeout(Math.min(10_000, data.timeoutMs ?? 10_000)),
  });

  if (!response.ok) throw new Error(`Contact notification failed with ${response.status}`);
  return { sent: true as const };
}

type UserAlertEmail = {
  to: string;
  title: string;
  body?: string | null;
  targetHref?: string | null;
  ctaLabel?: string | null;
  idempotencyKey?: string | null;
  deliveryId?: string | null;
};

export class EmailDeliveryUncertainError extends Error {
  code = "EMAIL_DELIVERY_UNCERTAIN" as const;
}

function escapeEmailHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function notificationTarget(targetHref?: string | null) {
  const base = new URL(getPublicSiteUrl());
  try {
    const target = new URL(targetHref || "/me", base);
    if (target.origin !== base.origin) return new URL("/me", base).toString();
    return target.toString();
  } catch {
    return new URL("/me", base).toString();
  }
}

export async function sendUserAlertEmail(data: UserAlertEmail) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const configuredFrom = normalizeRavaajEmailSender(process.env.NOTIFICATION_EMAIL_FROM?.trim() || process.env.EMAIL_OTP_FROM?.trim() || "");
  if (!apiKey || !configuredFrom || process.env.NOTIFICATION_EMAIL_ENABLED === "false") {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const subject = data.title.trim().slice(0, 160) || "اعلان جدید رواج";
  const body = (data.body ?? "برای دیدن جزئیات وارد حساب رواج شو.").trim();
  const ctaLabel = (data.ctaLabel || "مشاهده در رواج").trim().slice(0, 60);
  const safeTitle = escapeEmailHtml(subject);
  const safeBody = escapeEmailHtml(body);
  const safeCta = escapeEmailHtml(ctaLabel);
  const absoluteTarget = notificationTarget(data.targetHref);
  const siteHost = new URL(getPublicSiteUrl()).host;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (data.idempotencyKey) headers["Idempotency-Key"] = data.idempotencyKey.slice(0, 256);

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({
        from: configuredFrom,
        to: [data.to],
        reply_to: getRavaajSupportEmailAddress(),
        subject,
        text: `${subject}\n\n${body}\n\n${ctaLabel}: ${absoluteTarget}\n\nرواج — ${siteHost}`,
        html: `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
  </head>
  <body dir="rtl" style="direction:rtl;margin:0;background:#f6f4f9;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#18151f">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center" style="padding:24px 12px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #e7e1ed;border-radius:20px;overflow:hidden">
            <tr>
              <td style="height:4px;background:#6d28d9;font-size:0;line-height:0">&nbsp;</td>
            </tr>
            <tr>
              <td lang="fa" dir="rtl" align="right" style="direction:rtl;padding:26px;text-align:right">
                <div style="font-size:18px;font-weight:900;color:#6d28d9">رواج</div>
                <div dir="ltr" style="direction:ltr;text-align:right;margin-top:2px;font-size:11px;color:#91899a">${siteHost}</div>
                <h1 dir="rtl" style="direction:rtl;margin:20px 0 8px;font-size:21px;line-height:1.9;color:#18151f">${safeTitle}</h1>
                <p dir="rtl" style="direction:rtl;margin:0;color:#6b6472;font-size:14px;line-height:2.1;white-space:pre-wrap">${safeBody}</p>
                <a href="${absoluteTarget}" dir="rtl" style="direction:rtl;display:inline-block;margin-top:22px;background:#6d28d9;color:#fff;text-decoration:none;border-radius:12px;padding:11px 18px;font-size:13px;font-weight:900">${safeCta}</a>
                <p dir="rtl" style="direction:rtl;margin:22px 0 0;border-top:1px solid #eee9f2;padding-top:16px;color:#958d9d;font-size:11px;line-height:1.9">این پیام برای اطلاع‌رسانی حساب رواج ارسال شده است. تنظیمات دریافت را از حساب خودت می‌توانی تغییر بدهی.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
        tags: data.deliveryId ? [{ name: "rawag_delivery_id", value: data.deliveryId.slice(0, 256) }] : undefined,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const uncertain = new EmailDeliveryUncertainError("Resend request ended without a definitive provider response.");
    uncertain.cause = error;
    throw uncertain;
  }

  const payload = await response.json().catch(() => null) as { id?: string; message?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.message || `User alert email failed with ${response.status}`);
  }
  return { sent: true as const, id: payload?.id ?? null };
}

type ContactReplyEmail = {
  to: string;
  subject: string;
  body: string;
  trackingId: string;
  idempotencyKey?: string;
};

/**
 * Sends an admin-approved reply to a contact form message.
 *
 * Email is only ever dispatched from an explicit admin action; drafts never
 * reach this function. The caller persists sentAt/lastError around it.
 */
export async function sendContactReplyEmail(data: ContactReplyEmail) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const configuredFrom = normalizeRavaajEmailSender(
    process.env.NOTIFICATION_EMAIL_FROM?.trim()
      || process.env.EMAIL_OTP_FROM?.trim()
      || "",
  );
  if (!apiKey || !configuredFrom) {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const safeSubject = escapeEmailHtml(data.subject.trim().slice(0, 160) || "پاسخ رواج");
  const safeBody = escapeEmailHtml(data.body.trim());
  const siteHost = new URL(getPublicSiteUrl()).host;
  const supportEmail = getRavaajSupportEmailAddress();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (data.idempotencyKey) headers["Idempotency-Key"] = data.idempotencyKey.slice(0, 256);

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({
        from: configuredFrom,
        to: [data.to],
        reply_to: supportEmail,
        subject: data.subject.trim().slice(0, 160) || "پاسخ رواج",
        text: `${data.subject.trim()}\n\n${data.body.trim()}\n\nرواج — ${siteHost}\nکد پیگیری: ${data.trackingId}\nپاسخ به این ایمیل به پشتیبانی رواج می‌رسد: ${supportEmail}`,
        html: `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light">
  </head>
  <body dir="rtl" style="direction:rtl;margin:0;background:#f6f4f9;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#18151f">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center" style="padding:24px 12px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #e7e1ed;border-radius:20px;overflow:hidden">
            <tr>
              <td style="height:4px;background:#6d28d9;font-size:0;line-height:0">&nbsp;</td>
            </tr>
            <tr>
              <td lang="fa" dir="rtl" align="right" style="direction:rtl;padding:26px;text-align:right">
                <div style="font-size:18px;font-weight:900;color:#6d28d9">رواج</div>
                <div dir="ltr" style="direction:ltr;text-align:right;margin-top:2px;font-size:11px;color:#91899a">${siteHost}</div>
                <h1 dir="rtl" style="direction:rtl;margin:20px 0 8px;font-size:19px;line-height:1.9;color:#18151f">${safeSubject}</h1>
                <div dir="rtl" style="direction:rtl;margin:0;color:#4b4552;font-size:14px;line-height:2.1;white-space:pre-wrap">${safeBody}</div>
                <p dir="rtl" style="direction:rtl;margin:22px 0 0;border-top:1px solid #eee9f2;padding-top:16px;color:#958d9d;font-size:11px;line-height:1.9">این پاسخ در پیگیری پیام شما با کد ${escapeEmailHtml(data.trackingId)} از طرف تیم رواج ارسال شده است. با پاسخ به همین ایمیل، پیام شما به پشتیبانی رواج می‌رسد.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const uncertain = new EmailDeliveryUncertainError("Resend request ended without a definitive provider response.");
    uncertain.cause = error;
    throw uncertain;
  }

  const payload = await response.json().catch(() => null) as { id?: string; message?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.message || `Contact reply email failed with ${response.status}`);
  }
  return { sent: true as const, id: payload?.id ?? null };
}
