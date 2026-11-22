import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const validStatus = new Set(["new", "reviewing", "contacted", "scheduled", "completed", "cancelled"]);

export async function GET(request: Request) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, ["services.view", "services.manage"])) {
    return NextResponse.json({ message: "دسترسی مجاز نیست." }, { status: 403 });
  }
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const query = (params.get("q") || "").trim().slice(0, 80);
  const rows = await prisma.serviceRequest.findMany({
    where: {
      ...(status && validStatus.has(status) ? { status } : {}),
      ...(query ? { OR: [
        { name: { contains: query, mode: "insensitive" } },
        { contact: { contains: query, mode: "insensitive" } },
        { id: { contains: query, mode: "insensitive" } },
      ] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, serviceName: true, serviceId: true, subcategory: true,
      name: true, contact: true, description: true, status: true,
      attachmentName: true, preferredStartsAt: true, preferredEndsAt: true, createdAt: true, updatedAt: true,
      consultationSlot: { select: { startsAt: true, endsAt: true, localDay: true, localTime: true } },
    },
  });
  return NextResponse.json({ requests: rows }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "services.manage")) {
    return NextResponse.json({ message: "دسترسی مجاز نیست." }, { status: 403 });
  }
  let body: { id?: unknown; status?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ message: "اطلاعات نامعتبر است." }, { status: 400 }); }
  const id = typeof body.id === "string" ? body.id : "";
  const status = typeof body.status === "string" ? body.status : "";
  if (!/^SV-\d{13}-[A-F0-9]{6}$/.test(id) || !validStatus.has(status)) {
    return NextResponse.json({ message: "شناسه یا وضعیت معتبر نیست." }, { status: 400 });
  }
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.serviceRequest.findUnique({ where: { id }, select: { status: true } });
      if (!current) throw new Error("NOT_FOUND");
      if (current.status === "cancelled" && status !== "cancelled") throw new Error("CANCELLED");
      await tx.serviceRequest.update({ where: { id }, data: { status } });
      if (status === "cancelled") {
        await tx.serviceConsultationSlot.updateMany({ where: { requestId: id }, data: { requestId: null } });
      }
    });
  } catch (error) {
    return NextResponse.json({
      message: error instanceof Error && error.message === "NOT_FOUND"
        ? "درخواست پیدا نشد."
        : "تغییر وضعیت ممکن نیست؛ درخواست لغوشده قابل بازگشایی نیست.",
    }, { status: 409 });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
