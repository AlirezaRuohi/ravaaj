import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type CronRunInput = {
  job: string;
  ok: boolean;
  startedAt: Date;
  finishedAt: Date;
  result?: Record<string, unknown>;
  error?: string;
};

function safeError(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 1000) : String(error).slice(0, 1000);
}

export async function recordCronRun(input: CronRunInput) {
  const recordId = `CRON-${input.job}`;
  const existing = await prisma.adminRecord.findFirst({
    where: { entity: "cronRuns", recordId },
  });
  const previous = (existing?.data ?? {}) as { history?: unknown[] };
  const run = {
    ok: input.ok,
    startedAt: input.startedAt.toISOString(),
    finishedAt: input.finishedAt.toISOString(),
    durationMs: input.finishedAt.getTime() - input.startedAt.getTime(),
    result: input.result ?? null,
    error: input.error ?? null,
  };
  const data = {
    id: recordId,
    title: `Cron · ${input.job}`,
    status: input.ok ? "healthy" : "failed",
    lastRun: run,
    history: [run, ...(Array.isArray(previous.history) ? previous.history : [])].slice(0, 20),
    updatedAt: input.finishedAt.toISOString(),
  } as Prisma.InputJsonValue;
  if (existing) {
    await prisma.adminRecord.update({ where: { id: existing.id }, data: { status: input.ok ? "healthy" : "failed", data } });
  } else {
    await prisma.adminRecord.create({ data: { entity: "cronRuns", recordId, status: input.ok ? "healthy" : "failed", data } });
  }
}

export async function reportOperationalError(scope: string, error: unknown, details?: Record<string, unknown>) {
  const message = safeError(error);
  console.error(`[${scope}]`, message);
  const webhook = process.env.OPS_ALERT_WEBHOOK_URL?.trim();
  if (!webhook) return;
  await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: "rawag",
      scope,
      message,
      details: details ?? {},
      occurredAt: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(8_000),
  }).catch(() => undefined);
}
