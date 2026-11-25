import { NextResponse } from "next/server";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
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
  try {
    return await readAvailability(request);
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    return NextResponse.json({
      code: "SERVICE_SCHEMA_NOT_READY",
      message: "زمان‌های مشاوره فعلاً در دسترس نیست. کمی بعد دوباره تلاش کن.",
    }, { ...noStore, status: 503 });
  }
}

async function readAvailability(request: Request) {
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
      return NextResponse.json({
        timezone: SERVICE_TIME_ZONE, mode: "automatic", slots: await readAutomaticSlots(requestedDay, now),
      }, noStore);
    }
    const suggestedDay = availableDays[0] ?? null;
    return NextResponse.json({
      timezone: SERVICE_TIME_ZONE, mode: "automatic", availableDays, suggestedDay,
      slots: suggestedDay ? await readAutomaticSlots(suggestedDay, now) : [],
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

async function readAutomaticSlots(day: string, now: Date) {
  const candidates = automaticSlotsForDay(day, now);
  const blocked = await prisma.serviceConsultationSlot.findMany({
    where: {
      id: { in: candidates.map((slot) => slot.id) },
      OR: [{ requestId: { not: null } }, { active: false }],
    },
    select: { id: true },
  });
  const blockedIds = new Set(blocked.map((slot) => slot.id));
  return candidates.filter((slot) => !blockedIds.has(slot.id)).map(toPublicSlot);
}
