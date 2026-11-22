import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  automaticAvailableDays, automaticSlotsForDay, iranDayTime, permittedSlot,
  SERVICE_AUTOMATIC_SLOT_PREFIX, SERVICE_BOOKING_HORIZON_MS, SERVICE_TIME_ZONE,
} from "@/lib/services/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { headers: { "Cache-Control": "no-store" } };

function toPublicSlot(slot: { id: string; startsAt: Date; endsAt: Date }) {
  return {
    id: slot.id,
    ...iranDayTime(slot.startsAt),
    startsAt: slot.startsAt.toISOString(),
    endsAt: slot.endsAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const now = new Date();
  const end = new Date(now.getTime() + SERVICE_BOOKING_HORIZON_MS);
  const requestedDay = new URL(request.url).searchParams.get("day");

  // Even inactive or already-booked admin intervals mean the admin has set a schedule.
  // Booked automatic intervals (auto-*) do not themselves switch off the fallback.
  const manual = await prisma.serviceConsultationSlot.findFirst({
    where: {
      id: { not: { startsWith: SERVICE_AUTOMATIC_SLOT_PREFIX } },
      startsAt: { gte: now, lte: end },
    },
    select: { id: true },
  });

  if (!manual) {
    const availableDays = automaticAvailableDays(now);
    if (requestedDay !== null) {
      if (!availableDays.includes(requestedDay)) {
        return NextResponse.json({
          timezone: SERVICE_TIME_ZONE, mode: "automatic", slots: [],
        }, noStore);
      }
      const candidates = automaticSlotsForDay(requestedDay, now);
      const blocked = await prisma.serviceConsultationSlot.findMany({
        where: {
          id: { in: candidates.map((slot) => slot.id) },
          OR: [{ requestId: { not: null } }, { active: false }],
        },
        select: { id: true },
      });
      const blockedIds = new Set(blocked.map((slot) => slot.id));
      return NextResponse.json({
        timezone: SERVICE_TIME_ZONE, mode: "automatic",
        slots: candidates.filter((slot) => !blockedIds.has(slot.id)).map(toPublicSlot),
      }, noStore);
    }
    return NextResponse.json({
      timezone: SERVICE_TIME_ZONE, mode: "automatic",
      availableDays, slots: [],
    }, noStore);
  }

  const slots = await prisma.serviceConsultationSlot.findMany({
    where: {
      id: { not: { startsWith: SERVICE_AUTOMATIC_SLOT_PREFIX } },
      active: true,
      requestId: null,
      startsAt: { gte: now, lte: end },
    },
    orderBy: { startsAt: "asc" },
    take: 300,
    select: { id: true, startsAt: true, endsAt: true },
  });
  return NextResponse.json({
    timezone: SERVICE_TIME_ZONE, mode: "managed",
    slots: slots.filter((slot) => permittedSlot(slot.startsAt, now)).map(toPublicSlot),
  }, noStore);
}
