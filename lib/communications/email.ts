import { isContactEmailEnabled } from "@/lib/config/email-features";
import { emailTextHtml, escapeEmailHtml, renderRawagEmail } from "@/lib/communications/email-template";
type ContactNotification = {
  trackingId: string;
  name: string;
  contact: string;
  subject: string;
  message: string;
};

export async function sendContactNotification(data: ContactNotification) {
  if (!isContactEmailEnabled()) return { sent: false as const, reason: "not-configured" as const };
  const apiKey = process.env.RESEND_API_KEY!.trim();
  const to = process.env.CONTACT_NOTIFICATION_TO!.trim();

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_OTP_FROM?.trim() || "رواج <login@rawag.ir>",
      to: [to],
      subject: `[${data.trackingId}] پیام جدید تماس با رواج`,
      text: `نام: ${data.name}\nراه ارتباطی: ${data.contact}\nموضوع: ${data.subject}\n\n${data.message}`,
      html: renderRawagEmail({
        title: "پیام جدید تماس با رواج",
        eyebrow: data.trackingId,
        description: data.subject,
        contentHtml: `<p style="margin:0 0 10px;text-align:center;"><strong>نام:</strong> ${escapeEmailHtml(data.name)}</p><p style="margin:0 0 10px;text-align:center;"><strong>راه ارتباطی:</strong> ${escapeEmailHtml(data.contact)}</p><p style="margin:0;text-align:center;">${emailTextHtml(data.message)}</p>`,
        footer: "این پیام از فرم تماس رواج ارسال شده است.",
      }),
      reply_to: data.contact.includes("@") ? data.contact : undefined,
    }),
    signal: AbortSignal.timeout(10_000),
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

function notificationTarget(targetHref?: string | null) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://rawag.ir";
  let base: URL;
  try {
    base = new URL(configured);
  } catch {
    base = new URL("https://rawag.ir");
  }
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
  const configuredFrom = process.env.NOTIFICATION_EMAIL_FROM?.trim() || process.env.EMAIL_OTP_FROM?.trim();
  if (!apiKey || !configuredFrom || process.env.NOTIFICATION_EMAIL_ENABLED === "false") {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const subject = data.title.trim().slice(0, 160) || "اعلان جدید رواج";
  const body = (data.body ?? "برای دیدن جزئیات وارد حساب رواج شو.").trim();
  const ctaLabel = (data.ctaLabel || "مشاهده در رواج").trim().slice(0, 60);
  const absoluteTarget = notificationTarget(data.targetHref);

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
        subject,
        text: `${subject}\n\n${body}\n\n${ctaLabel}: ${absoluteTarget}\n\nرواج — rawag.ir`,
        html: renderRawagEmail({
          title: subject,
          eyebrow: "اعلان حساب",
          description: body,
          action: { href: absoluteTarget, label: ctaLabel },
          footer: "این پیام برای اطلاع‌رسانی حساب رواج ارسال شده است. تنظیمات دریافت را از حساب خودت می‌توانی تغییر بدهی.",
        }),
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
