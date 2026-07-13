import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const DAILY_MAINTENANCE_JOB = "daily-maintenance";

export const DEFAULT_MAINTENANCE_CURSORS = {
  campaignNearEndCursor: null,
  campaignReconcileCursor: null,
  mediaCursor: null,
} as const;

export async function ensureDailyMaintenanceCheckpoint() {
  const existing = await prisma.maintenanceCheckpoint.findUnique({
    where: { job: DAILY_MAINTENANCE_JOB },
  });
  if (existing) return existing;

  try {
    return await prisma.maintenanceCheckpoint.create({
      data: {
        job: DAILY_MAINTENANCE_JOB,
        status: "idle",
        cursors: DEFAULT_MAINTENANCE_CURSORS,
        metadata: { source: "durable-background-jobs" },
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError
      && error.code === "P2002"
    ) {
      return prisma.maintenanceCheckpoint.findUniqueOrThrow({
        where: { job: DAILY_MAINTENANCE_JOB },
      });
    }
    throw error;
  }
}
