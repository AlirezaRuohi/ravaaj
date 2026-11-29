import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { newsletterUnsubscribeToken } from "@/lib/communications/newsletter";
import { isNewsletterEmailEnabled } from "@/lib/config/email-features";
import { getPublicSiteUrl } from "@/lib/site-url";
import { getRavaajSupportEmailAddress, normalizeRavaajEmailSender } from "@/lib/communications/email-domain";

type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}
function text(value: unknown, max = 10_000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function due(value: unknown, now: Date) {
  if (!value) return true;
  const timestamp = Date.parse(String(value));
  return Number.isFinite(timestamp) && timestamp <= now.getTime();
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char] ?? char);
}

async function sendEmail(input: { email: string; subject: string; body: string; unsubscribeUrl: string }) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      from: normalizeRavaajEmailSender(process.env.NEWSLETTER_FROM?.trim() || process.env.EMAIL_OTP_FROM?.trim() || "رواج <login@ravaaj.ir>"),
      to: [input.email],
      reply_to: getRavaajSupportEmailAddress(),
      subject: input.subject,
      text: `${input.body}\n\nلغو عضویت: ${input.unsubscribeUrl}`,
      html: `<div lang="fa" dir="rtl" style="direction:rtl;text-align:right;font-family:Tahoma,Arial,sans-serif;line-height:2;color:#172033"><div>${escapeHtml(input.body).replaceAll("\n", "<br>")}</div><hr style="border:0;border-top:1px solid #eee;margin:24px 0"><p style="font-size:12px"><a href="${escapeHtml(input.unsubscribeUrl)}">لغو عضویت از خبرنامه رواج</a></p></div>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Resend newsletter failed with ${response.status}`);
}

export async function runNewsletterCampaignDelivery(now = new Date(), options: { batchSize?: number; deadlineAt?: number } = {}) {
  if (!isNewsletterEmailEnabled()) return { processed: 0, sent: 0, failed: 0, campaignId: null, disabled: true };
  const batchSize = Math.min(50, Math.max(1, Math.floor(options.batchSize ?? 15)));
  const deadlineAt = options.deadlineAt ?? Date.now() + 30_000;
  const campaigns = await prisma.adminRecord.findMany({
    where: { entity: "communicationCampaigns", status: { in: ["scheduled", "approved", "sending"] } },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  const campaign = campaigns.find((row) => {
    const data = object(row.data);
    const channels = Array.isArray(data.channelSet) ? data.channelSet.map(String) : [String(data.channel ?? "")];
    const segment = text(data.segment, 100).toLowerCase();
    const approved = data.approvalRequired !== true || row.status === "approved" || Boolean(data.approvedAt);
    return approved && channels.includes("email") && ["newsletter", "newsletter:active", "all_newsletter"].includes(segment) && due(data.scheduledAt, now) && Boolean(text(data.subject || data.title, 200)) && Boolean(text(data.body || data.message, 10_000));
  });
  if (!campaign) return { processed: 0, sent: 0, failed: 0, campaignId: null };

  const campaignData = object(campaign.data);
  let processed = 0;
  let sent = 0;
  let failed = 0;
  let cursor: string | undefined;
  let exhausted = false;
  const scanSize = Math.max(50, batchSize * 4);

  while (processed < batchSize && Date.now() < deadlineAt && !exhausted) {
    const subscribers = await prisma.newsletterSubscriber.findMany({
      where: { status: "active" },
      orderBy: { id: "asc" },
      take: scanSize,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!subscribers.length) {
      exhausted = true;
      break;
    }
    cursor = subscribers.at(-1)?.id;
    exhausted = subscribers.length < scanSize;

    const subscriberIds = subscribers.map((subscriber) => subscriber.id);
    const existingRows = await prisma.communicationDelivery.findMany({
      where: { campaignRecordId: campaign.recordId, subscriberId: { in: subscriberIds }, channel: "email" },
    });
    const existingBySubscriberId = new Map(existingRows.map((row) => [row.subscriberId, row]));

    let scannedInPage = 0;
    for (let index = 0; index < subscribers.length; index += 1) {
      if (processed >= batchSize || Date.now() >= deadlineAt) break;
      scannedInPage = index + 1;
      const subscriber = subscribers[index]!;
      const email = subscriber.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
      const existing = existingBySubscriberId.get(subscriber.id);
      if (existing?.status === "sent") continue;

      processed += 1;
      const recordId = existing?.id || `DEL-${crypto.createHash("sha256").update(`${campaign.recordId}:${subscriber.id}`).digest("hex").slice(0, 28).toUpperCase()}`;
      const attempts = (existing?.attempts ?? 0) + 1;
      const siteUrl = getPublicSiteUrl();
      const unsubscribeUrl = `${siteUrl}/api/newsletter/unsubscribe?id=${encodeURIComponent(subscriber.id)}&token=${encodeURIComponent(newsletterUnsubscribeToken(subscriber.id))}`;

      try {
        await sendEmail({
          email,
          subject: text(campaignData.subject || campaignData.title, 200),
          body: text(campaignData.body || campaignData.message),
          unsubscribeUrl,
        });
        sent += 1;
        await prisma.communicationDelivery.upsert({
          where: { campaignRecordId_subscriberId_channel: { campaignRecordId: campaign.recordId, subscriberId: subscriber.id, channel: "email" } },
          create: {
            id: recordId,
            campaignRecordId: campaign.recordId,
            subscriberId: subscriber.id,
            channel: "email",
            status: "sent",
            attempts,
            sentAt: now,
          },
          update: { status: "sent", attempts, sentAt: now, lastError: null },
        });
      } catch (error) {
        failed += 1;
        const lastError = error instanceof Error ? error.message.slice(0, 500) : "unknown";
        await prisma.communicationDelivery.upsert({
          where: { campaignRecordId_subscriberId_channel: { campaignRecordId: campaign.recordId, subscriberId: subscriber.id, channel: "email" } },
          create: {
            id: recordId,
            campaignRecordId: campaign.recordId,
            subscriberId: subscriber.id,
            channel: "email",
            status: "failed",
            attempts,
            lastError,
          },
          update: { status: "failed", attempts, lastError },
        });
      }
    }
    if (scannedInPage < subscribers.length) exhausted = false;
  }

  const previousStats = object(campaignData.stats);
  const likelyComplete = exhausted && failed === 0 && Date.now() < deadlineAt;
  await prisma.adminRecord.update({
    where: { id: campaign.id },
    data: {
      status: likelyComplete ? "completed" : "sending",
      data: {
        ...campaignData,
        status: likelyComplete ? "completed" : "sending",
        stats: {
          ...previousStats,
          sent: Number(previousStats.sent || 0) + sent,
          failed: Number(previousStats.failed || 0) + failed,
        },
        lastDeliveryAt: now.toISOString(),
        ...(likelyComplete ? { completedAt: now.toISOString() } : {}),
      } as Prisma.InputJsonValue,
    },
  });
  return { processed, sent, failed, campaignId: campaign.recordId, completed: likelyComplete };
}
