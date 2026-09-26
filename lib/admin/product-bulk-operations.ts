import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AdminSession } from "@/lib/auth/admin-auth";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { createApprovalRequest } from "@/lib/admin/approval-service";
import {
  updateAdminProduct,
  type ProductAdminContext,
} from "@/lib/admin/product-management";

export type ProductBulkAction = "approve" | "pause" | "category";

type BulkRowResult = {
  id: string;
  status: "updated" | "approval_requested" | "failed";
  message?: string;
  approvalId?: string;
};

type ProductBulkPayload = {
  version: 1;
  requestedByAdminId: string;
  requestedByEmail: string;
  requestIp?: string;
  requestUserAgent?: string;
  action: ProductBulkAction;
  category?: string;
  ids: string[];
  cursor: number;
  results: BulkRowResult[];
  selectionMode: "page" | "all_filtered" | "retry_failed";
  snapshotAt: string;
};

function object(value: Prisma.JsonValue): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => String(item)).filter(Boolean)
    : [];
}

function parsePayload(value: Prisma.JsonValue): ProductBulkPayload {
  const data = object(value);
  const action = data.action;
  if (action !== "approve" && action !== "pause" && action !== "category") {
    throw new Error("INVALID_BULK_ACTION");
  }
  const rawResults = Array.isArray(data.results) ? data.results : [];
  const results = rawResults
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    .map((item) => ({
      id: String(item.id ?? ""),
      status: item.status === "updated" || item.status === "approval_requested" ? item.status : "failed",
      message: typeof item.message === "string" ? item.message : undefined,
      approvalId: typeof item.approvalId === "string" ? item.approvalId : undefined,
    })) as BulkRowResult[];

  return {
    version: 1,
    requestedByAdminId: String(data.requestedByAdminId ?? ""),
    requestedByEmail: String(data.requestedByEmail ?? ""),
    requestIp: typeof data.requestIp === "string" ? data.requestIp : undefined,
    requestUserAgent: typeof data.requestUserAgent === "string" ? data.requestUserAgent : undefined,
    action,
    category: typeof data.category === "string" ? data.category : undefined,
    ids: stringArray(data.ids),
    cursor: Math.max(0, Number(data.cursor) || 0),
    results,
    selectionMode:
      data.selectionMode === "all_filtered" || data.selectionMode === "retry_failed"
        ? data.selectionMode
        : "page",
    snapshotAt: typeof data.snapshotAt === "string" ? data.snapshotAt : new Date().toISOString(),
  };
}

function resultSummary(payload: ProductBulkPayload) {
  const updated = payload.results.filter((row) => row.status === "updated").length;
  const approvalRequested = payload.results.filter((row) => row.status === "approval_requested").length;
  const failed = payload.results.filter((row) => row.status === "failed").length;
  return {
    total: payload.ids.length,
    processed: Math.min(payload.cursor, payload.ids.length),
    updated,
    approvalRequested,
    failed,
    remaining: Math.max(0, payload.ids.length - payload.cursor),
  };
}

export async function createProductBulkJob(input: {
  session: AdminSession;
  requestId: string;
  action: ProductBulkAction;
  category?: string;
  ids: string[];
  selectionMode: ProductBulkPayload["selectionMode"];
  ipAddress?: string;
  userAgent?: string;
}) {
  const ids = Array.from(new Set(input.ids.map((id) => id.trim()).filter(Boolean))).slice(0, 10_000);
  if (!ids.length) throw new Error("EMPTY_BULK_SELECTION");
  if (input.action === "category" && !input.category?.trim()) {
    throw new Error("CATEGORY_REQUIRED");
  }

  const dedupeKey = `admin-products-bulk:${input.session.adminId}:${input.requestId}`;
  return prisma.backgroundJob.upsert({
    where: { dedupeKey },
    update: {},
    create: {
      type: "admin.products.bulk",
      dedupeKey,
      status: "queued",
      payload: {
        version: 1,
        requestedByAdminId: input.session.adminId,
        requestedByEmail: input.session.email,
        requestIp: input.ipAddress,
        requestUserAgent: input.userAgent,
        action: input.action,
        category: input.category?.trim() || undefined,
        ids,
        cursor: 0,
        results: [],
        selectionMode: input.selectionMode,
        snapshotAt: new Date().toISOString(),
      } as Prisma.InputJsonValue,
      priority: 0,
      maxAttempts: 20,
    },
  });
}

async function executeBulkRow(
  payload: ProductBulkPayload,
  id: string,
  session: AdminSession,
): Promise<BulkRowResult> {
  const context: ProductAdminContext = {
    actorAdminId: session.adminId,
    actorEmail: session.email,
    ipAddress: payload.requestIp,
    userAgent: payload.requestUserAgent,
  };

  try {
    if (payload.action === "category") {
      const result = await updateAdminProduct(
        id,
        {
          category: payload.category,
          reason: "ویرایش گروهی دسته‌بندی از فهرست محصولات",
        },
        context,
      );
      return result.ok
        ? { id, status: "updated" }
        : { id, status: "failed", message: result.error };
    }

    const nextStatus = payload.action === "approve" ? "approved" : "paused";
    if (isSuperAdmin(session)) {
      const result = await updateAdminProduct(
        id,
        {
          status: nextStatus,
          reason: payload.action === "approve"
            ? "تأیید گروهی از فهرست محصولات"
            : "توقف گروهی از فهرست محصولات",
        },
        context,
      );
      return result.ok
        ? { id, status: "updated" }
        : { id, status: "failed", message: result.error };
    }

    const requiredPermissions =
      payload.action === "approve"
        ? ["products.approve", "products.edit_review"]
        : ["products.pause", "products.edit_review"];
    const approval = await createApprovalRequest({
      actionKind: "admin.specialized_update",
      targetEntity: "products",
      targetId: id,
      actionType: "sensitive_product_update",
      payload: {
        slug: "products",
        id,
        body: {
          status: nextStatus,
          reason: payload.action === "approve"
            ? "تأیید گروهی با تأیید دوم"
            : "توقف گروهی با تأیید دوم",
        },
        sensitiveFields: ["status"],
      },
      requiredPermissions,
      permissionMode: "all",
      requestedByAdminId: session.adminId,
      requestedByEmail: session.email,
      requestIp: payload.requestIp,
      requestUserAgent: payload.requestUserAgent,
      title: payload.action === "approve"
        ? "تأیید گروهی محصول"
        : "توقف گروهی محصول",
      riskLevel: "high",
    });
    return { id, status: "approval_requested", approvalId: approval.id };
  } catch (error) {
    return {
      id,
      status: "failed",
      message: error instanceof Error ? error.message.slice(0, 300) : "UNKNOWN_ERROR",
    };
  }
}

export async function processProductBulkJob(input: {
  jobId: string;
  session: AdminSession;
  chunkSize?: number;
}) {
  const workerId = `admin-bulk:${input.session.adminId}:${crypto.randomUUID()}`;
  const staleBefore = new Date(Date.now() - 5 * 60_000);
  const claimed = await prisma.backgroundJob.updateMany({
    where: {
      id: input.jobId,
      type: "admin.products.bulk",
      OR: [
        { status: "queued" },
        { status: "running", lockedAt: { lt: staleBefore } },
      ],
    },
    data: {
      status: "running",
      lockedAt: new Date(),
      lockedBy: workerId,
      attempts: { increment: 1 },
      startedAt: new Date(),
      lastError: null,
    },
  });

  let job = await prisma.backgroundJob.findUnique({ where: { id: input.jobId } });
  if (!job || job.type !== "admin.products.bulk") throw new Error("BULK_JOB_NOT_FOUND");
  let payload = parsePayload(job.payload);
  if (payload.requestedByAdminId !== input.session.adminId) throw new Error("BULK_JOB_FORBIDDEN");

  if (!claimed.count) {
    return {
      id: job.id,
      status: job.status,
      ...resultSummary(payload),
      results: payload.results,
      snapshotAt: payload.snapshotAt,
    };
  }

  const chunkSize = Math.min(50, Math.max(5, Math.floor(input.chunkSize ?? 25)));
  const end = Math.min(payload.ids.length, payload.cursor + chunkSize);
  const nextResults = [...payload.results];
  for (let index = payload.cursor; index < end; index += 1) {
    const id = payload.ids[index];
    nextResults.push(await executeBulkRow(payload, id, input.session));
  }
  payload = { ...payload, cursor: end, results: nextResults };
  const completed = end >= payload.ids.length;

  await prisma.backgroundJob.updateMany({
    where: { id: job.id, status: "running", lockedBy: workerId },
    data: {
      status: completed ? "completed" : "queued",
      payload: payload as unknown as Prisma.InputJsonValue,
      result: completed
        ? (resultSummary(payload) as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      lockedAt: null,
      lockedBy: null,
      finishedAt: completed ? new Date() : null,
      lastError: null,
    },
  });

  job = await prisma.backgroundJob.findUniqueOrThrow({ where: { id: job.id } });
  return {
    id: job.id,
    status: job.status,
    ...resultSummary(payload),
    results: payload.results,
    snapshotAt: payload.snapshotAt,
  };
}

export async function getProductBulkJob(jobId: string, session: AdminSession) {
  const job = await prisma.backgroundJob.findUnique({ where: { id: jobId } });
  if (!job || job.type !== "admin.products.bulk") return null;
  const payload = parsePayload(job.payload);
  if (payload.requestedByAdminId !== session.adminId) return null;
  return {
    id: job.id,
    status: job.status,
    ...resultSummary(payload),
    results: payload.results,
    snapshotAt: payload.snapshotAt,
    action: payload.action,
    selectionMode: payload.selectionMode,
  };
}

export async function retryFailedProductBulkJob(input: {
  jobId: string;
  session: AdminSession;
  requestId: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const job = await prisma.backgroundJob.findUnique({ where: { id: input.jobId } });
  if (!job || job.type !== "admin.products.bulk") throw new Error("BULK_JOB_NOT_FOUND");
  const payload = parsePayload(job.payload);
  if (payload.requestedByAdminId !== input.session.adminId) throw new Error("BULK_JOB_FORBIDDEN");
  const failedIds = payload.results.filter((row) => row.status === "failed").map((row) => row.id);
  return createProductBulkJob({
    session: input.session,
    requestId: input.requestId,
    action: payload.action,
    category: payload.category,
    ids: failedIds,
    selectionMode: "retry_failed",
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
}
