import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { assertWorkspaceFinanceAccess } from "@/lib/workspaces/service";

function clean(value: unknown, max = 500) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const { id } = await params;
  try { await assertWorkspaceFinanceAccess(userId, id); } catch { return NextResponse.json({ message: "دسترسی مالی نداری." }, { status: 403 }); }
  const profile = await prisma.billingProfile.findUnique({ where: { workspaceId: id } });
  return NextResponse.json({ billingProfile: profile }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const { id } = await params;
  try { await assertWorkspaceFinanceAccess(userId, id); } catch { return NextResponse.json({ message: "دسترسی مالی نداری." }, { status: 403 }); }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const profile = await prisma.billingProfile.upsert({
    where: { workspaceId: id },
    create: {
      workspaceId: id,
      legalName: clean(body.legalName, 160) || null,
      registrationNumber: clean(body.registrationNumber, 80) || null,
      nationalId: clean(body.nationalId, 80) || null,
      economicCode: clean(body.economicCode, 80) || null,
      billingAddress: clean(body.billingAddress, 800) || null,
      financeEmail: clean(body.financeEmail, 160) || null,
    },
    update: {
      legalName: clean(body.legalName, 160) || null,
      registrationNumber: clean(body.registrationNumber, 80) || null,
      nationalId: clean(body.nationalId, 80) || null,
      economicCode: clean(body.economicCode, 80) || null,
      billingAddress: clean(body.billingAddress, 800) || null,
      financeEmail: clean(body.financeEmail, 160) || null,
    },
  });
  return NextResponse.json({ ok: true, billingProfile: profile });
}
