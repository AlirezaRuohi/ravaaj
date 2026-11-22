import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { iranDayTime, permittedSlot, SERVICE_BOOKING_HORIZON_MS, SERVICE_TIME_ZONE } from "@/lib/services/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const now = new Date();
  const slots = await prisma.serviceConsultationSlot.findMany({
    where: {
      active: true,
      requestId: null,
      startsAt: { gte: now, lte: new Date(now.getTime() + SERVICE_BOOKING_HORIZON_MS) },
    },
    orderBy: { startsAt: "asc" },
    take: 300,
    select: { id: true, startsAt: true, endsAt: true },
  });
  return NextResponse.json({
    timezone: SERVICE_TIME_ZONE,
    slots: slots.filter((slot) => permittedSlot(slot.startsAt, now)).map((slot) => ({
      id: slot.id,
      ...iranDayTime(slot.startsAt),
      startsAt: slot.startsAt.toISOString(),
      endsAt: slot.endsAt.toISOString(),
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}
