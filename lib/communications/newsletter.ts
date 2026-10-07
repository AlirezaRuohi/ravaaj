import crypto from "crypto";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";
import { isNewsletterEmailEnabled } from "@/lib/config/email-features";
import { escapeEmailHtml, renderRawagEmail } from "@/lib/communications/email-template";

export function createNewsletterToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashNewsletterToken(token: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(token).digest("hex");
}

export function newsletterTokenMatches(token: string, expectedHash: string) {
  const actual = Buffer.from(hashNewsletterToken(token));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/** Stable, non-reversible token so every campaign can reuse the same
 * unsubscribe URL without storing plaintext tokens or invalidating old mail. */
export function newsletterUnsubscribeToken(recordId: string) {
  return crypto
    .createHmac("sha256", sessionSigningSecret())
    .update(`newsletter-unsubscribe:${recordId}`)
    .digest("base64url");
}

export function newsletterUnsubscribeTokenMatches(recordId: string, token: string, legacyHash?: string) {
  if (legacyHash && newsletterTokenMatches(token, legacyHash)) return true;
  const expected = Buffer.from(newsletterUnsubscribeToken(recordId));
  const actual = Buffer.from(token);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function newsletterConfirmationExpiresAt(now = Date.now()) {
  return new Date(now + 24 * 60 * 60 * 1000).toISOString();
}

export function isNewsletterConfirmationExpired(value: unknown, now = Date.now()) {
  if (typeof value !== "string") return true;
  const timestamp = new Date(value).getTime();
  return !Number.isFinite(timestamp) || timestamp <= now;
}

export async function sendNewsletterConfirmation(input: {
  email: string;
  recordId: string;
  confirmToken: string;
  unsubscribeToken: string;
}) {
  if (!isNewsletterEmailEnabled()) return { sent: false as const };
  const apiKey = process.env.RESEND_API_KEY!.trim();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
  const confirmUrl = `${siteUrl}/api/newsletter/confirm?id=${encodeURIComponent(input.recordId)}&token=${encodeURIComponent(input.confirmToken)}`;
  const unsubscribeUrl = `${siteUrl}/api/newsletter/unsubscribe?id=${encodeURIComponent(input.recordId)}&token=${encodeURIComponent(input.unsubscribeToken)}`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      from: process.env.EMAIL_OTP_FROM?.trim() || "رواج <login@rawag.ir>",
      to: [input.email],
      subject: "تایید عضویت در خبرنامه رواج",
      text: `برای تایید عضویت این لینک را باز کنید:\n${confirmUrl}\n\nاگر این درخواست را ثبت نکرده‌اید، از این لینک استفاده کنید:\n${unsubscribeUrl}`,
      html: renderRawagEmail({
        title: "تأیید عضویت در خبرنامه رواج",
        eyebrow: "خبرنامه رواج",
        description: "برای تکمیل عضویت، ایمیل خود را تأیید کن.",
        action: { href: confirmUrl, label: "تأیید عضویت" },
        contentHtml: `<p style="margin:0;text-align:center;font-size:12px;color:#8e8695;">اگر این درخواست را ثبت نکرده‌ای، <a href="${escapeEmailHtml(unsubscribeUrl)}" style="color:#6d28d9;text-decoration:underline;">لغو درخواست</a>.</p>`,
        footer: "پس از تأیید، ایمیل‌های خبرنامه رواج برایت ارسال می‌شوند.",
      }),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Newsletter email failed with ${response.status}`);
  return { sent: true as const };
}
