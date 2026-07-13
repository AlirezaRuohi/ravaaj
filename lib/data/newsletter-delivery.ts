import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { newsletterUnsubscribeToken } from "@/lib/communications/newsletter";
import { isNewsletterEmailEnabled } from "@/lib/config/email-features";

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
      from: process.env.NEWSLETTER_FROM?.trim() || process.env.EMAIL_OTP_FROM?.trim() || "رواج <login@rawag.ir>",
      to: [input.email],
      subject: input.subject,
      text: `${input.body}\n\nلغو عضویت: ${input.unsubscribeUrl}`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:2;color:#172033"><div>${escapeHtml(input.body).replaceAll("\n", "<br>")}</div><hr style="border:0;border-top:1px solid #eee;margin:24px 0"><p style="font-size:12px"><a href="${escapeHtml(input.unsubscribeUrl)}">لغو عضویت از خبرنامه رواج</a></p></div>`,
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
    const subscribers = await prisma.adminRecord.findMany({
      where: { entity: "newsletter", status: "active" },
      orderBy: { id: "asc" },
      take: scanSize,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!subscribers.length) { exhausted = true; break; }
    cursor = subscribers.at(-1)?.id;
    exhausted = subscribers.length < scanSize;

    const deliveryIds = subscribers.map((subscriber) => `DEL-${crypto.createHash("sha256").update(`${campaign.recordId}:${subscriber.recordId}`).digest("hex").slice(0, 28).toUpperCase()}`);
    const existingRows = await prisma.adminRecord.findMany({ where: { entity: "communicationDeliveries", recordId: { in: deliveryIds } } });
    const existingById = new Map(existingRows.map((row) => [row.recordId, row]));

    let scannedInPage = 0;
    for (let index = 0; index < subscribers.length; index += 1) {
      if (processed >= batchSize || Date.now() >= deadlineAt) break;
      scannedInPage = index + 1;
      const subscriber = subscribers[index]!;
      const subscriberData = object(subscriber.data);
      const email = text(subscriberData.email, 320).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
      const recordId = deliveryIds[index]!;
      const existing = existingById.get(recordId);
      if (existing?.status === "sent") continue;
      processed += 1;
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
      const unsubscribeUrl = `${siteUrl}/api/newsletter/unsubscribe?id=${encodeURIComponent(subscriber.recordId)}&token=${encodeURIComponent(newsletterUnsubscribeToken(subscriber.recordId))}`;
      try {
        await sendEmail({ email, subject: text(campaignData.subject || campaignData.title, 200), body: text(campaignData.body || campaignData.message), unsubscribeUrl });
        sent += 1;
        await prisma.adminRecord.upsert({ where: { entity_recordId: { entity: "communicationDeliveries", recordId } }, create: { entity: "communicationDeliveries", recordId, status: "sent", data: { id: recordId, campaignId: campaign.recordId, subscriberId: subscriber.recordId, channel: "email", sentAt: now.toISOString() } }, update: { status: "sent", data: { id: recordId, campaignId: campaign.recordId, subscriberId: subscriber.recordId, channel: "email", sentAt: now.toISOString() } } });
      } catch (error) {
        failed += 1;
        await prisma.adminRecord.upsert({ where: { entity_recordId: { entity: "communicationDeliveries", recordId } }, create: { entity: "communicationDeliveries", recordId, status: "failed", data: { id: recordId, campaignId: campaign.recordId, subscriberId: subscriber.recordId, channel: "email", attempts: Number(object(existing?.data).attempts || 0) + 1, error: error instanceof Error ? error.message.slice(0, 500) : "unknown", updatedAt: now.toISOString() } }, update: { status: "failed", data: { ...object(existing?.data), attempts: Number(object(existing?.data).attempts || 0) + 1, error: error instanceof Error ? error.message.slice(0, 500) : "unknown", updatedAt: now.toISOString() } } });
      }
    }
    if (scannedInPage < subscribers.length) exhausted = false;
  }
  const previousStats = object(campaignData.stats);
  // Completion is based on actually reaching the end of the subscriber set,
  // not on how many already-sent rows happened to be in the first page.
  const likelyComplete = exhausted && failed === 0 && Date.now() < deadlineAt;
  await prisma.adminRecord.update({ where: { id: campaign.id }, data: { status: likelyComplete ? "completed" : "sending", data: { ...campaignData, status: likelyComplete ? "completed" : "sending", stats: { ...previousStats, sent: Number(previousStats.sent || 0) + sent, failed: Number(previousStats.failed || 0) + failed }, lastDeliveryAt: now.toISOString(), ...(likelyComplete ? { completedAt: now.toISOString() } : {}) } as Prisma.InputJsonValue } });
  return { processed, sent, failed, campaignId: campaign.recordId, completed: likelyComplete };
}
