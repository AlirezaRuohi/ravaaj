import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { status?: string; reference?: string };
  if (!["processing", "settled", "rejected"].includes(String(body.status))) return NextResponse.json({ error: "وضعیت تسویه نامعتبر است." }, { status: 400 });
  const settlement = await prisma.campaignSettlement.findUnique({ where: { id }, select: { id: true, campaignId: true, status: true, metadata: true } });
  if (!settlement) return NextResponse.json({ error: "تسویه پیدا نشد." }, { status: 404 });
  if (!["eligible", "processing"].includes(settlement.status)) return NextResponse.json({ error: "این تسویه آماده پردازش نیست." }, { status: 409 });
  const now = new Date();
  await prisma.$transaction([
    prisma.campaignSettlement.update({ where: { id }, data: { status: String(body.status), processedAt: now, settledAt: body.status === "settled" ? now : null, metadata: { ...(settlement.metadata && typeof settlement.metadata === "object" && !Array.isArray(settlement.metadata) ? settlement.metadata as object : {}), reference: String(body.reference ?? "").trim() || null, processedByAdminId: admin.adminId } } }),
    prisma.campaign.update({ where: { id: settlement.campaignId }, data: { fundStatus: body.status === "settled" ? "settled" : String(body.status) } }),
  ]);
  return NextResponse.json({ ok: true });
}
