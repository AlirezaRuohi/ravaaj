import { isContactEmailEnabled } from "@/lib/config/email-features";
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
};

function escapeEmailHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export async function sendUserAlertEmail(data: UserAlertEmail) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const configuredFrom = process.env.EMAIL_OTP_FROM?.trim();
  if (!apiKey || !configuredFrom) {
    return { sent: false as const, reason: "not-configured" as const };
  }

  const subject = data.title.trim().slice(0, 160) || "اعلان جدید رواج";
  const body = (data.body ?? "برای مشاهده جزئیات وارد حساب رواج شو.").trim();
  const safeTitle = escapeEmailHtml(subject);
  const safeBody = escapeEmailHtml(body);
  const absoluteTarget = data.targetHref?.startsWith("/")
    ? `https://rawag.ir${data.targetHref}`
    : data.targetHref?.startsWith("https://rawag.ir")
      ? data.targetHref
      : "https://rawag.ir/me";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: configuredFrom,
      to: [data.to],
      subject,
      text: `${subject}\n\n${body}\n\n${absoluteTarget}`,
      html: `<!doctype html><html lang="fa" dir="rtl"><body style="margin:0;background:#f6f4f9;font-family:Tahoma,Arial,sans-serif;color:#18151f"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fff;border:1px solid #e7e1ed;border-radius:20px"><tr><td style="padding:26px;text-align:right"><div style="font-size:18px;font-weight:900;color:#6d28d9">رواج</div><h1 style="margin:20px 0 8px;font-size:21px;line-height:1.8">${safeTitle}</h1><p style="margin:0;color:#6b6472;font-size:14px;line-height:2">${safeBody}</p><a href="${absoluteTarget}" style="display:inline-block;margin-top:20px;background:#6d28d9;color:#fff;text-decoration:none;border-radius:12px;padding:11px 18px;font-size:13px;font-weight:900">مشاهده در رواج</a></td></tr></table></td></tr></table></body></html>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`User alert email failed with ${response.status}`);
  }
  return { sent: true as const };
}
