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

function successfulMaintenanceScopes(input: CronRunInput): string[] {
  if (input.job !== "daily-maintenance") return [];
  const scopes = new Set<string>(["cron:daily-maintenance:record"]);
  const tasks = input.result?.tasks;
  if (tasks && typeof tasks === "object" && !Array.isArray(tasks)) {
    for (const [name, value] of Object.entries(tasks)) {
      if (value && typeof value === "object" && !Array.isArray(value) && (value as Record<string, unknown>).ok === true) {
        scopes.add(`cron:daily-maintenance:${name}`);
      }
    }
  }
  if (input.ok) scopes.add("cron:daily-maintenance");
  return [...scopes];
}

export async function resolveOperationalScope(scope: string, resolvedAt = new Date()) {
  const normalizedScope = scope.trim().slice(0, 180);
  if (!normalizedScope) return 0;
  const resolvedAtIso = resolvedAt.toISOString();
  return prisma.$executeRaw`
    UPDATE "admin_records"
    SET
      "status" = 'resolved',
      "data" = "data" || jsonb_build_object(
        'status', 'resolved',
        'resolvedAt', ${resolvedAtIso},
        'resolution', 'scope-recovered'
      ),
      "updatedAt" = ${resolvedAt}
    WHERE "entity" = 'incidents'
      AND "status" = 'open'
      AND "data"->>'scope' = ${normalizedScope}
  `;
}

export async function recordCronRun(input: CronRunInput) {
  const durationMs = Math.max(0, input.finishedAt.getTime() - input.startedAt.getTime());
  await prisma.cronRun.create({
    data: {
      job: input.job,
      ok: input.ok,
      startedAt: input.startedAt,
      finishedAt: input.finishedAt,
      durationMs,
      result: input.result === undefined
        ? Prisma.JsonNull
        : input.result as Prisma.InputJsonValue,
      error: input.error?.slice(0, 2000) ?? null,
    },
  });

  // A successful task is the recovery signal for operational incidents created
  // by that exact scope. Resolve atomically after durable cron telemetry exists.
  const recoveryScopes = successfulMaintenanceScopes(input);
  if (recoveryScopes.length) {
    await Promise.all(recoveryScopes.map((scope) => resolveOperationalScope(scope, input.finishedAt)))
      .catch((error) => console.error("[observability:resolve-failed]", safeError(error)));
  }

  // Keep the telemetry table bounded without making the cron path depend on a
  // generic JSON history document. Detailed runs remain queryable by time/job.
  const retentionBefore = new Date(input.finishedAt.getTime() - 90 * 86_400_000);
  await prisma.cronRun.deleteMany({
    where: { finishedAt: { lt: retentionBefore } },
  });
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
