import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { iranLocalToUtc, permittedSlot, SERVICE_TIME_ZONE } from "@/lib/services/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const invalid = (message: string, status = 400) => NextResponse.json({ message }, { status });

export async function GET() {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, ["services.view", "services.manage"])) return invalid("دسترسی مجاز نیست.", 403);
  const slots = await prisma.serviceConsultationSlot.findMany({
    where: { startsAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    orderBy: { startsAt: "asc" },
    take: 400,
    select: { id: true, localDay: true, localTime: true, startsAt: true, endsAt: true, active: true, requestId: true },
  });
  return NextResponse.json({ timezone: SERVICE_TIME_ZONE, slots }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "services.manage")) return invalid("دسترسی مجاز نیست.", 403);
  let body: { day?: unknown; from?: unknown; to?: unknown; duration?: unknown };
  try { body = await request.json(); } catch { return invalid("اطلاعات معتبر نیست."); }
  const day = typeof body.day === "string" ? body.day : "";
  const from = typeof body.from === "string" ? body.from : "";
  const to = typeof body.to === "string" ? body.to : "";
  const duration = Number(body.duration);
  if (![15, 30, 45, 60, 90].includes(duration)) return invalid("مدت تماس معتبر نیست.");
  const start = iranLocalToUtc(day, from);
  const end = iranLocalToUtc(day, to);
  if (!start || !end || start >= end || !permittedSlot(start) || end.getTime() - start.getTime() > 8 * 60 * 60 * 1000)
    return invalid("تاریخ یا بازه زمانی معتبر نیست؛ زمان باید در ۹۰ روز آینده و با حداقل ۲ ساعت فاصله باشد.");
  if ((end.getTime() - start.getTime()) % (duration * 60 * 1000) !== 0)
    return invalid("بازه زمانی باید مضربی از مدت هر تماس باشد.");
  const slots = [];
  for (let value = start.getTime(); value < end.getTime(); value += duration * 60 * 1000) {
    const at = new Date(value);
    const local = new Intl.DateTimeFormat("en-GB", {
      timeZone: SERVICE_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(at);
    slots.push({ localDay: day, localTime: local, startsAt: at, endsAt: new Date(value + duration * 60 * 1000) });
  }
  if (slots.length > 32) return invalid("حداکثر ۳۲ بازه در هر ثبت قابل تعریف است.");
  try {
    const result = await prisma.serviceConsultationSlot.createMany({ data: slots, skipDuplicates: true });
    return NextResponse.json({ ok: true, created: result.count }, { status: 201 });
  } catch (error) {
    console.error("Service availability creation failed", error);
    return invalid("ثبت زمان‌ها انجام نشد یا بازه‌ها با زمان‌های قبلی تداخل دارند.", 409);
  }
}

export async function PATCH(request: Request) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "services.manage")) return invalid("دسترسی مجاز نیست.", 403);
  let body: { id?: unknown; active?: unknown };
  try { body = await request.json(); } catch { return invalid("اطلاعات معتبر نیست."); }
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^c[a-z0-9]{20,40}$/.test(id) || typeof body.active !== "boolean") return invalid("اطلاعات معتبر نیست.");
  const result = await prisma.serviceConsultationSlot.updateMany({
    where: { id, requestId: null },
    data: { active: body.active },
  });
  if (!result.count) return invalid("این بازه رزرو شده یا پیدا نشد.", 409);
  return NextResponse.json({ ok: true });
}
