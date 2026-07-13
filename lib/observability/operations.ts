import crypto from "crypto";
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

const SENSITIVE_DETAIL_KEY = /authorization|cookie|token|secret|password|api[-_]?key|merchant/i;

function sanitizedDetails(value: unknown, depth = 0): unknown {
  if (depth > 3) return "[truncated]";
  if (value == null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return value.slice(0, 500);
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizedDetails(item, depth + 1));
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).slice(0, 40).map(([key, item]) => [key, SENSITIVE_DETAIL_KEY.test(key) ? "[redacted]" : sanitizedDetails(item, depth + 1)]));
  }
  return String(value).slice(0, 500);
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
  const safeDetails = sanitizedDetails(details ?? {}) as Record<string, unknown>;
  const occurredAt = new Date();
  const fingerprint = crypto.createHash("sha256").update(`${scope}\u001f${message}`).digest("hex").slice(0, 24).toUpperCase();
  const recordId = `INC-${fingerprint}`;
  try {
    const existing = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "incidents", recordId } } });
    const previous = existing?.data && typeof existing.data === "object" && !Array.isArray(existing.data)
      ? existing.data as Record<string, unknown>
      : {};
    const data = {
      id: recordId,
      title: `خطای عملیاتی · ${scope}`,
      status: "open",
      severity: "high",
      riskLevel: "high",
      scope: scope.slice(0, 180),
      message,
      fingerprint,
      count: Math.max(0, Number(previous.count) || 0) + 1,
      details: safeDetails,
      firstSeenAt: typeof previous.firstSeenAt === "string" ? previous.firstSeenAt : occurredAt.toISOString(),
      lastSeenAt: occurredAt.toISOString(),
    } as Prisma.InputJsonValue;
    await prisma.adminRecord.upsert({
      where: { entity_recordId: { entity: "incidents", recordId } },
      create: { entity: "incidents", recordId, status: "open", riskLevel: "high", data },
      update: { status: "open", riskLevel: "high", data },
    });
  } catch (persistenceError) {
    console.error("[observability:persist-failed]", safeError(persistenceError));
  }
  const webhook = process.env.OPS_ALERT_WEBHOOK_URL?.trim();
  if (!webhook) return;
  await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: "rawag",
      scope,
      message,
      details: safeDetails,
      fingerprint,
      occurredAt: occurredAt.toISOString(),
    }),
    signal: AbortSignal.timeout(8_000),
  }).catch(() => undefined);
}
