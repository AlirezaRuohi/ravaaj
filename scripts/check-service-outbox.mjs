import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

try {
  const type = "service.request-email";
  const now = Date.now();
  const [queued, overdue, failed, stuck] = await Promise.all([
    prisma.backgroundJob.count({ where: { type, status: "queued" } }),
    prisma.backgroundJob.count({
      where: { type, status: "queued", runAt: { lt: new Date(now - 26 * 60 * 60_000) } },
    }),
    prisma.backgroundJob.count({ where: { type, status: "failed" } }),
    prisma.backgroundJob.count({
      where: { type, status: "running", lockedAt: { lt: new Date(now - 15 * 60_000) } },
    }),
  ]);
  const ok = overdue + failed + stuck === 0;
  console.log(JSON.stringify({ ok, queued, overdue, failed, stuck }));
  if (!ok) process.exitCode = 1;
} catch {
  console.error("Service outbox status is unavailable.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
