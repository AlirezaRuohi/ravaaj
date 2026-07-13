import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type AdminAuditContext = {
  actorEmail?: string;
  actorAdminId?: string;
  ipAddress?: string;
  userAgent?: string;
};

export type AdminAuditInput = {
  actionType: string;
  targetEntity: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
};

type AuditTx = Prisma.TransactionClient;

type NormalizedAudit = {
  id: string;
  actorAdminId: string | null;
  actorEmail: string | null;
  actionType: string;
  targetEntity: string;
  targetId: string;
  beforeValue: Prisma.InputJsonValue;
  afterValue: Prisma.InputJsonValue;
  reason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
};

function toInputJson(value: unknown): Prisma.InputJsonValue {
  if (value === undefined) return {};
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
    .join(",")}}`;
}

function normalizedAudit(context: AdminAuditContext, input: AdminAuditInput): NormalizedAudit {
  return {
    id: `AUD-${crypto.randomUUID()}`,
    actorAdminId: context.actorAdminId ?? null,
    actorEmail: context.actorEmail?.slice(0, 320) ?? null,
    actionType: input.actionType.slice(0, 180),
    targetEntity: input.targetEntity.slice(0, 180),
    targetId: input.targetId.slice(0, 500),
    beforeValue: toInputJson(input.before),
    afterValue: toInputJson(input.after),
    reason: input.reason?.slice(0, 2000) ?? null,
    ipAddress: context.ipAddress?.slice(0, 128) ?? null,
    userAgent: context.userAgent?.slice(0, 1000) ?? null,
    createdAt: new Date(),
  };
}

function v2Hash(previousHash: string, event: NormalizedAudit) {
  const payload = [
    "rawag-admin-audit-v2",
    previousHash,
    event.id,
    event.actorAdminId ?? "",
    event.actorEmail ?? "",
    event.actionType,
    event.targetEntity,
    event.targetId,
    canonicalJson(event.beforeValue),
    canonicalJson(event.afterValue),
    event.reason ?? "",
    event.ipAddress ?? "",
    event.userAgent ?? "",
    event.createdAt.toISOString(),
  ].join("\u001f");
  return `v2:${crypto.createHash("sha256").update(payload).digest("hex")}`;
}

/**
 * Appends an audit entry inside the caller transaction. The advisory lock
 * serializes all writers, while the v2 hash covers the complete stored event.
 * Callers that can wait on this lock use READ COMMITTED deliberately: the
 * lookup after the wait must see the newest committed chain head.
 */
export async function appendAdminAudit(
  tx: AuditTx,
  context: AdminAuditContext,
  input: AdminAuditInput,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('rawag-admin-audit-chain'))`;
  const last = await tx.adminAuditLog.findFirst({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { hash: true },
  });
  const previousHash = last?.hash ?? "GENESIS";
  const event = normalizedAudit(context, input);
  const hash = v2Hash(previousHash, event);
  return tx.adminAuditLog.create({
    data: {
      ...event,
      previousHash,
      hash,
    },
  });
}

export async function writeAdminAudit(
  context: AdminAuditContext,
  input: AdminAuditInput,
) {
  return prisma.$transaction(
    (tx) => appendAdminAudit(tx, context, input),
    // A statement-level snapshot after the advisory lock sees the latest chain
    // head. SERIALIZABLE could retain a snapshot from before the lock wait and
    // fork the hash chain under concurrent writers.
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}

export async function verifyAdminAuditChain(options: { limit?: number } = {}) {
  const limit = Math.min(1000, Math.max(1, Math.floor(options.limit ?? 100)));
  const rows = await prisma.adminAuditLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  rows.reverse();
  let previousRowHash: string | null = null;
  let checked = 0;
  for (const row of rows) {
    if (previousRowHash && row.previousHash !== previousRowHash) {
      return { ok: false as const, checked, brokenAtId: row.id, reason: "previous_hash_mismatch" };
    }
    if (row.hash?.startsWith("v2:")) {
      const expected = v2Hash(row.previousHash ?? "GENESIS", {
        id: row.id,
        actorAdminId: row.actorAdminId,
        actorEmail: row.actorEmail,
        actionType: row.actionType,
        targetEntity: row.targetEntity,
        targetId: row.targetId,
        beforeValue: toInputJson(row.beforeValue),
        afterValue: toInputJson(row.afterValue),
        reason: row.reason,
        ipAddress: row.ipAddress,
        userAgent: row.userAgent,
        createdAt: row.createdAt,
      });
      if (expected !== row.hash) {
        return { ok: false as const, checked, brokenAtId: row.id, reason: "event_hash_mismatch" };
      }
    }
    previousRowHash = row.hash ?? null;
    checked += 1;
  }
  return { ok: true as const, checked };
}
