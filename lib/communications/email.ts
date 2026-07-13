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
