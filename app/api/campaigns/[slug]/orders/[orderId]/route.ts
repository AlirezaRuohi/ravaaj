import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { FULFILLMENT_STATUSES } from "@/lib/campaign-finance";
import { decodeSlug } from "@/lib/slugify";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const { slug, orderId } = await params;
  const body = (await request.json().catch(() => ({}))) as { status?: string; trackingCode?: string; carrier?: string; note?: string };
  if (!(FULFILLMENT_STATUSES as readonly string[]).includes(String(body.status))) return NextResponse.json({ error: "وضعیت تحویل نامعتبر است." }, { status: 400 });
  const order = await prisma.campaignOrder.findFirst({ where: { id: orderId, campaign: { slug: decodeSlug(slug), creatorId: userId } }, include: { reward: { select: { requiresShipping: true } } } });
  if (!order) return NextResponse.json({ error: "سفارش پیدا نشد." }, { status: 404 });
  if (body.status === "shipped" && order.reward?.requiresShipping && !String(body.trackingCode ?? order.trackingCode ?? "").trim()) return NextResponse.json({ error: "برای هدیه فیزیکی کد رهگیری لازم است." }, { status: 400 });
  const updated = await prisma.campaignOrder.update({ where: { id: order.id }, data: { fulfillmentStatus: String(body.status), trackingCode: String(body.trackingCode ?? "").trim() || order.trackingCode, carrier: String(body.carrier ?? "").trim() || order.carrier, fulfillmentNote: String(body.note ?? "").trim().slice(0, 1000) || order.fulfillmentNote, fulfilledAt: ["delivered", "digital_delivered", "service_completed"].includes(String(body.status)) ? new Date() : null } });
  return NextResponse.json({ ok: true, order: updated });
}
