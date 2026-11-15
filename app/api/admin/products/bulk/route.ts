import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  createProductBulkJob,
  getProductBulkJob,
  processProductBulkJob,
  retryFailedProductBulkJob,
  type ProductBulkAction,
} from "@/lib/admin/product-bulk-operations";
import {
  parseAnalyticsRange,
  resolveProductAnalyticsSelectionIds,
} from "@/lib/product-analytics/reports";

const MAX_BODY_BYTES = 131072;

export const dynamic = "force-dynamic";

type StartBody = {
  requestId?: string;
  action?: ProductBulkAction;
  category?: string;
  selectionMode?: "page" | "all_filtered";
  ids?: string[];
  filters?: Record<string, string>;
  jobId?: string;
  retryFailedJobId?: string;
};

function validRequestId(value: string | undefined) {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
}

function actionAllowed(session: Awaited<ReturnType<typeof getAdminSession>>, action: ProductBulkAction) {
  if (!session) return false;
  if (action === "category") return hasPermission(session, "products.edit_review");
  if (action === "approve") {
    return hasPermission(session, "products.approve") && hasPermission(session, "products.edit_review");
  }
  return hasPermission(session, "products.pause") && hasPermission(session, "products.edit_review");
}

function filtersToParams(filters: Record<string, string> | undefined) {
  const allowed = new Set([
    "q",
    "status",
    "category",
    "owner",
    "metricFilter",
    "source",
    "coverage",
    "publishedFrom",
    "publishedTo",
    "from",
    "to",
    "timezone",
  ]);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    if (allowed.has(key) && typeof value === "string" && value.trim()) {
      params.set(key, value.trim().slice(0, 160));
    }
  }
  if (!params.get("timezone")) params.set("timezone", "Asia/Tehran");
  return params;
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "products.view")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const jobId = new URL(request.url).searchParams.get("jobId") || "";
  if (!jobId) return NextResponse.json({ error: "JOB_ID_REQUIRED" }, { status: 400 });
  const job = await getProductBulkJob(jobId, session);
  if (!job) return NextResponse.json({ error: "BULK_JOB_NOT_FOUND" }, { status: 404 });
  return NextResponse.json(job);
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as StartBody;
  try {
    if (body.jobId) {
      const existing = await getProductBulkJob(body.jobId, session);
      if (!existing) return NextResponse.json({ error: "BULK_JOB_NOT_FOUND" }, { status: 404 });
      if (!actionAllowed(session, existing.action)) {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
      return NextResponse.json(await processProductBulkJob({ jobId: body.jobId, session }));
    }

    if (body.retryFailedJobId) {
      if (!validRequestId(body.requestId)) {
        return NextResponse.json({ error: "VALID_REQUEST_ID_REQUIRED" }, { status: 400 });
      }
      const previous = await getProductBulkJob(body.retryFailedJobId, session);
      if (!previous) return NextResponse.json({ error: "BULK_JOB_NOT_FOUND" }, { status: 404 });
      if (!actionAllowed(session, previous.action)) {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
      const retry = await retryFailedProductBulkJob({
        jobId: body.retryFailedJobId,
        session,
        requestId: body.requestId!,
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      });
      return NextResponse.json(
        await processProductBulkJob({ jobId: retry.id, session }),
        { status: 202 },
      );
    }

    const action = body.action;
    if (!action || !["approve", "pause", "category"].includes(action)) {
      return NextResponse.json({ error: "INVALID_BULK_ACTION" }, { status: 400 });
    }
    if (!actionAllowed(session, action)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (!validRequestId(body.requestId)) {
      return NextResponse.json({ error: "VALID_REQUEST_ID_REQUIRED" }, { status: 400 });
    }

    let ids: string[];
    const selectionMode = body.selectionMode === "all_filtered" ? "all_filtered" : "page";
    if (selectionMode === "all_filtered") {
      const params = filtersToParams(body.filters);
      const range = parseAnalyticsRange(params);
      const snapshot = await resolveProductAnalyticsSelectionIds({
        q: params.get("q") || "",
        status: params.get("status") || "",
        category: params.get("category") || "",
        owner: params.get("owner") || "",
        metricFilter: params.get("metricFilter") || "",
        source: params.get("source") || "",
        coverageFilter: params.get("coverage") || "",
        publishedFrom: params.get("publishedFrom") || "",
        publishedTo: params.get("publishedTo") || "",
        range,
        limit: 10_000,
      });
      if (snapshot.truncated) {
        return NextResponse.json(
          { error: "BULK_SELECTION_EXCEEDS_LIMIT", limit: snapshot.limit },
          { status: 413 },
        );
      }
      ids = snapshot.ids;
    } else {
      ids = Array.from(new Set((body.ids ?? []).map((id) => String(id).trim()).filter(Boolean)));
    }

    const job = await createProductBulkJob({
      session,
      requestId: body.requestId!,
      action,
      category: body.category?.trim().slice(0, 120),
      ids,
      selectionMode,
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.json(
      await processProductBulkJob({ jobId: job.id, session }),
      { status: 202 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "BULK_OPERATION_FAILED";
    const status = message.includes("FORBIDDEN") ? 403 : message.includes("NOT_FOUND") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }

  });
}
