import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission, hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";

export type SensitiveActionKind =
  | "admin.entity_action"
  | "admin.specialized_delete"
  | "admin.specialized_update"
  | "admin.account_merge"
  | "admin.operation"
  | "campaign.settlement_process"
  | "campaign.stop_review";

export type ApprovalPayload = {
  actionKind: SensitiveActionKind;
  targetEntity: string;
  targetId: string;
  actionType: string;
  payload: Record<string, unknown>;
  requiredPermissions: string[];
  permissionMode?: "any" | "all";
  requestedByAdminId: string;
  requestedByEmail: string;
  requestIp?: string;
  requestUserAgent?: string;
};

type ApprovalStatus = "pending" | "executing" | "executed" | "rejected" | "expired" | "failed";

type ApprovalData = ApprovalPayload & {
  id: string;
  title: string;
  status: ApprovalStatus;
  riskLevel: "high" | "critical";
  createdAt: string;
  updatedAt: string;
  approvedByAdminId?: string;
  approvedByEmail?: string;
  rejectedByAdminId?: string;
  rejectedByEmail?: string;
  decisionNote?: string;
  decisionIp?: string;
  decisionUserAgent?: string;
  executionStartedAt?: string;
  executedAt?: string;
  failureReason?: string;
  expiresAt: string;
};

type ApprovalRecord = ApprovalData & { rowId: string };

function recordData(value: Prisma.JsonValue): ApprovalData {
  return value as unknown as ApprovalData;
}

function withoutRowId(record: ApprovalRecord): ApprovalData {
  const { rowId: _rowId, ...data } = record;
  return data;
}

function auditContext(input: { approver: AdminSession; ipAddress?: string; userAgent?: string }) {
  return {
    actorAdminId: input.approver.adminId,
    actorEmail: input.approver.email,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  };
}

export async function createApprovalRequest(
  input: ApprovalPayload & {
    title?: string;
    riskLevel?: "high" | "critical";
    expiresInMinutes?: number;
  },
) {
  const requiredPermissions = Array.from(
    new Set(input.requiredPermissions.map((permission) => permission.trim()).filter(Boolean)),
  );
  if (!requiredPermissions.length) {
    throw new Error("درخواست تأیید دوم بدون مجوز صریح قابل ثبت نیست.");
  }
  const id = `APR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const createdAt = new Date();
  const ttlMinutes = Math.min(Math.max(input.expiresInMinutes ?? 60, 5), 24 * 60);
  const data: ApprovalData = {
    ...input,
    requiredPermissions,
    permissionMode: input.permissionMode ?? "all",
    id,
    title: input.title ?? `تأیید دوم ${input.actionType}`,
    status: "pending",
    riskLevel: input.riskLevel ?? "high",
    createdAt: createdAt.toISOString(),
    updatedAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + ttlMinutes * 60_000).toISOString(),
  };

  await prisma.$transaction(
    async (tx) => {
      await tx.adminRecord.create({
        data: {
          entity: "approvals",
          recordId: id,
          status: "pending",
          riskLevel: data.riskLevel,
          data: data as unknown as Prisma.InputJsonValue,
        },
      });
      await appendAdminAudit(
        tx,
        {
          actorAdminId: input.requestedByAdminId,
          actorEmail: input.requestedByEmail,
          ipAddress: input.requestIp,
          userAgent: input.requestUserAgent,
        },
        {
          actionType: "second_approval_requested",
          targetEntity: input.targetEntity,
          targetId: input.targetId,
          before: {},
          after: { approvalId: id, actionType: input.actionType, expiresAt: data.expiresAt },
          reason: data.title,
        },
      );
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  return data;
}

export async function getApprovalRequest(id: string): Promise<ApprovalRecord | null> {
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: "approvals", recordId: id } },
  });
  return row ? { rowId: row.id, ...recordData(row.data) } : null;
}

function approverHasRequiredPermission(approver: AdminSession, approval: ApprovalData) {
  if (!approval.requiredPermissions.length) return false;
  return approval.permissionMode === "any"
    ? hasPermission(approver, approval.requiredPermissions)
    : hasEveryPermission(approver, approval.requiredPermissions);
}

function approvalExpired(approval: ApprovalData) {
  return !approval.expiresAt || new Date(approval.expiresAt).getTime() <= Date.now();
}

export async function rejectApprovalRequest(input: {
  id: string;
  approver: AdminSession;
  note?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const current = await getApprovalRequest(input.id);
  if (!current) return { ok: false as const, status: 404, error: "درخواست تأیید پیدا نشد." };
  if (current.status !== "pending") return { ok: false as const, status: 409, error: "این درخواست قبلاً تعیین تکلیف شده است." };
  if (approvalExpired(current)) return { ok: false as const, status: 410, error: "مهلت این درخواست تأیید تمام شده است؛ عملیات را دوباره ثبت کن." };
  if (current.requestedByAdminId === input.approver.adminId) return { ok: false as const, status: 403, error: "درخواست‌کننده نمی‌تواند درخواست خودش را رد یا تأیید کند." };
  if (!approverHasRequiredPermission(input.approver, current)) return { ok: false as const, status: 403, error: "مجوز لازم برای تصمیم‌گیری روی این درخواست را نداری." };

  const now = new Date().toISOString();
  const next: ApprovalData = {
    ...withoutRowId(current),
    status: "rejected",
    rejectedByAdminId: input.approver.adminId,
    rejectedByEmail: input.approver.email,
    decisionNote: input.note?.trim().slice(0, 1200),
    decisionIp: input.ipAddress,
    decisionUserAgent: input.userAgent,
    updatedAt: now,
  };

  const changed = await prisma.$transaction(
    async (tx) => {
      const result = await tx.adminRecord.updateMany({
        where: { id: current.rowId, status: "pending" },
        data: { status: "rejected", data: next as unknown as Prisma.InputJsonValue },
      });
      if (!result.count) return false;
      await appendAdminAudit(tx, auditContext(input), {
        actionType: "second_approval_rejected",
        targetEntity: current.targetEntity,
        targetId: current.targetId,
        before: { approvalId: current.id, status: current.status },
        after: { approvalId: current.id, status: next.status },
        reason: next.decisionNote,
      });
      return true;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!changed) return { ok: false as const, status: 409, error: "این درخواست هم‌زمان توسط ادمین دیگری بررسی شد." };
  return { ok: true as const, approval: next };
}

export async function claimApprovalRequest(input: {
  id: string;
  approver: AdminSession;
  note?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const current = await getApprovalRequest(input.id);
  if (!current) return { ok: false as const, status: 404, error: "درخواست تأیید پیدا نشد." };
  if (current.status !== "pending") return { ok: false as const, status: 409, error: "این درخواست قبلاً تعیین تکلیف شده است." };
  if (approvalExpired(current)) return { ok: false as const, status: 410, error: "مهلت این درخواست تأیید تمام شده است؛ عملیات را دوباره ثبت کن." };
  if (current.requestedByAdminId === input.approver.adminId) return { ok: false as const, status: 403, error: "تأیید باید توسط ادمین دیگری انجام شود." };
  if (!approverHasRequiredPermission(input.approver, current)) return { ok: false as const, status: 403, error: "مجوز لازم برای اجرای این عملیات را نداری." };

  const now = new Date().toISOString();
  const next: ApprovalData = {
    ...withoutRowId(current),
    status: "executing",
    approvedByAdminId: input.approver.adminId,
    approvedByEmail: input.approver.email,
    decisionNote: input.note?.trim().slice(0, 1200),
    decisionIp: input.ipAddress,
    decisionUserAgent: input.userAgent,
    executionStartedAt: now,
    updatedAt: now,
  };

  const changed = await prisma.$transaction(
    async (tx) => {
      const result = await tx.adminRecord.updateMany({
        where: { id: current.rowId, status: "pending" },
        data: { status: "executing", data: next as unknown as Prisma.InputJsonValue },
      });
      if (!result.count) return false;
      await appendAdminAudit(tx, auditContext(input), {
        actionType: "second_approval_claimed",
        targetEntity: current.targetEntity,
        targetId: current.targetId,
        before: { approvalId: current.id, status: current.status },
        after: { approvalId: current.id, status: next.status },
        reason: next.decisionNote,
      });
      return true;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!changed) return { ok: false as const, status: 409, error: "این درخواست هم‌زمان توسط ادمین دیگری بررسی شد." };
  return { ok: true as const, approval: next, rowId: current.rowId };
}

export async function expireStaleApprovalRequests(options: {
  limit?: number;
  now?: Date;
  deadlineAt?: number;
  staleExecutionMinutes?: number;
} = {}) {
  const now = options.now ?? new Date();
  const limit = Math.min(200, Math.max(1, Math.floor(options.limit ?? 50)));
  const staleBefore = new Date(now.getTime() - Math.max(10, options.staleExecutionMinutes ?? 30) * 60_000);
  const rows = await prisma.$queryRaw<Array<{ id: string; data: Prisma.JsonValue; status: string }>>(Prisma.sql`
    SELECT id, data, status
    FROM admin_records
    WHERE entity = 'approvals'
      AND (
        (
          status = 'pending'
          AND COALESCE(data->>'expiresAt', '') ~ '^\\d{4}-\\d{2}-\\d{2}T'
          AND (data->>'expiresAt')::timestamptz <= ${now}
        )
        OR (status = 'executing' AND "updatedAt" <= ${staleBefore})
      )
    ORDER BY "updatedAt" ASC
    LIMIT ${limit}
  `);
  let expired = 0;
  let failed = 0;
  let stoppedByDeadline = false;
  for (const row of rows) {
    if (options.deadlineAt && Date.now() >= options.deadlineAt) {
      stoppedByDeadline = true;
      break;
    }
    const current = recordData(row.data);
    const wasExecuting = row.status === "executing";
    const next: ApprovalData = {
      ...current,
      status: wasExecuting ? "failed" : "expired",
      decisionNote: current.decisionNote || (wasExecuting
        ? "اجرای عملیات در بازه امن تکمیل نشد و نیازمند بررسی دستی است."
        : "مهلت تأیید دوم به پایان رسید."),
      failureReason: wasExecuting ? "stale_execution_requires_manual_review" : current.failureReason,
      updatedAt: now.toISOString(),
    };
    const changed = await prisma.$transaction(
      async (tx) => {
        const result = await tx.adminRecord.updateMany({
          where: { id: row.id, status: row.status },
          data: { status: next.status, data: next as unknown as Prisma.InputJsonValue },
        });
        if (!result.count) return false;
        await appendAdminAudit(tx, { actorEmail: "system@rawag.ir" }, {
          actionType: wasExecuting ? "second_approval_execution_stale" : "second_approval_expired",
          targetEntity: current.targetEntity,
          targetId: current.targetId,
          before: { approvalId: current.id, status: row.status },
          after: { approvalId: current.id, status: next.status },
          reason: next.decisionNote,
        });
        return true;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (changed) {
      if (wasExecuting) failed += 1;
      else expired += 1;
    }
  }
  return { checked: expired + failed, expired, failed, stoppedByDeadline };
}

export async function completeApprovalRequest(input: {
  rowId: string;
  approval: ApprovalData;
  result?: unknown;
}) {
  const now = new Date().toISOString();
  const next: ApprovalData & { result?: unknown } = {
    ...input.approval,
    status: "executed",
    executedAt: now,
    updatedAt: now,
    ...(input.result === undefined ? {} : { result: input.result }),
  };
  await prisma.$transaction(
    async (tx) => {
      const changed = await tx.adminRecord.updateMany({
        where: { id: input.rowId, status: "executing" },
        data: { status: "executed", data: next as unknown as Prisma.InputJsonValue },
      });
      if (!changed.count) throw new Error("وضعیت درخواست تأیید هنگام ثبت نتیجه تغییر کرده است.");
      await appendAdminAudit(tx, {
        actorAdminId: input.approval.approvedByAdminId,
        actorEmail: input.approval.approvedByEmail,
        ipAddress: input.approval.decisionIp,
        userAgent: input.approval.decisionUserAgent,
      }, {
        actionType: "second_approval_executed",
        targetEntity: input.approval.targetEntity,
        targetId: input.approval.targetId,
        before: { approvalId: input.approval.id, status: input.approval.status },
        after: { approvalId: input.approval.id, status: next.status },
        reason: input.approval.decisionNote,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  return next;
}

export async function failApprovalRequest(input: {
  rowId: string;
  approval: ApprovalData;
  error: unknown;
}) {
  const now = new Date().toISOString();
  const next: ApprovalData = {
    ...input.approval,
    status: "failed",
    failureReason: input.error instanceof Error
      ? input.error.message.slice(0, 1200)
      : String(input.error).slice(0, 1200),
    updatedAt: now,
  };
  await prisma.$transaction(
    async (tx) => {
      const changed = await tx.adminRecord.updateMany({
        where: { id: input.rowId, status: "executing" },
        data: { status: "failed", data: next as unknown as Prisma.InputJsonValue },
      });
      if (!changed.count) return;
      await appendAdminAudit(tx, {
        actorAdminId: input.approval.approvedByAdminId,
        actorEmail: input.approval.approvedByEmail,
        ipAddress: input.approval.decisionIp,
        userAgent: input.approval.decisionUserAgent,
      }, {
        actionType: "second_approval_failed",
        targetEntity: input.approval.targetEntity,
        targetId: input.approval.targetId,
        before: { approvalId: input.approval.id, status: input.approval.status },
        after: { approvalId: input.approval.id, status: next.status, failureReason: next.failureReason },
        reason: next.failureReason,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  return next;
}
