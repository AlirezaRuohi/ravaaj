import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { parseNeedListQuery } from "@/lib/needs/list-query";
import { getNeedListData } from "@/lib/data/need-list";
import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { withApiErrors } from "@/lib/http/api-errors";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { dbCreateNeed, type NeedSubmission } from "@/lib/data/needs";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { resolveContentWorkspaceForUser } from "@/lib/workspaces/service";
import { prisma } from "@/lib/db/prisma";
import { logServerError } from "@/lib/observability/safe-log";
import { validateNeedSubmission } from "@/lib/needs/submission-validation";

export const dynamic = "force-dynamic";

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map((item) => stableJson(item)).join(",") + "]";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).sort().map((key) => JSON.stringify(key) + ":" + stableJson(record[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

function needIdempotency(input: { userId: string; workspaceId: string; clientKey: string | null; payload: NeedSubmission }) {
  const clientKey = input.clientKey?.trim() ?? "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(clientKey)) return null;
  return {
    key: sha256(`${input.userId}\0${input.workspaceId}\0${clientKey}`),
    payloadHash: sha256(stableJson({ ...input.payload, ownerWorkspaceId: input.workspaceId })),
  };
}

async function replayedNeedResponse(idempotency: { key: string; payloadHash: string }) {
  const existing = await prisma.need.findUnique({
    where: { submissionKey: idempotency.key },
    select: { slug: true, submissionPayloadHash: true },
  });
  if (!existing) return null;
  if (existing.submissionPayloadHash !== idempotency.payloadHash) {
    return NextResponse.json({ message: "این شناسه درخواست قبلاً با اطلاعات دیگری استفاده شده است." }, { status: 409 });
  }
  return NextResponse.json(
    { ok: true, slug: existing.slug, idempotent: true, message: "این نیاز قبلاً با همین درخواست ثبت شده است." },
    { status: 200 },
  );
}

export async function GET(request: Request) {
  return withApiErrors("app/api/needs/route.ts:GET", "دریافت نیاز", async () => {
    try {
      const data = await getNeedListData({ ...parseNeedListQuery(new URL(request.url).searchParams), includeMine: new URL(request.url).searchParams.get("includeMine") === "1" });
      return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
    } catch (error) {
      const prismaCode = typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : "";
      const databaseCode = typeof error === "object" && error !== null && "meta" in error
        ? String(((error as { meta?: { code?: unknown } }).meta?.code) ?? "")
        : "";
      const schemaDrift = prismaCode === "P2021"
        || prismaCode === "P2022"
        || (prismaCode === "P2010" && ["42P01", "42703", "42804", "42883"].includes(databaseCode));
      const code = schemaDrift
        ? "NEEDS_SCHEMA_OUT_OF_DATE"
        : prismaCode.startsWith("P10")
          ? "DATABASE_UNAVAILABLE"
          : "NEEDS_QUERY_FAILED";
      logServerError("needs_list_failed", error, { code, prismaCode, databaseCode });
      return NextResponse.json(
        { needs: [], code, message: "دریافت نیازها از دیتابیس ناموفق بود. لطفاً دوباره تلاش کنید." },
        { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
      );
    }
  });
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  return withApiErrors("app/api/needs/route.ts:POST", "ثبت نیاز", async () => {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "برای ثبت نیاز ابتدا وارد شو." }, { status: 401 });
    const limit = await consumeRateLimit({ namespace: "need-create", identifier: user.id, limit: 12, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

    const bodyResult = await readBoundedJsonObject(request, 64 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value as Partial<NeedSubmission>;
    const isIdea = body.contentKind === "idea";
    const validationIssues = validateNeedSubmission({ ...body, summary: body.summary ?? body.subtitle } as unknown as Record<string, unknown>, {
      requireBase: true,
      contentKind: isIdea ? "idea" : "need",
    });
    if (validationIssues.length) {
      return NextResponse.json({
        message: validationIssues[0].message,
        fields: validationIssues.map((issue) => issue.field),
      }, { status: 400 });
    }

    const activeMembership = await resolveContentWorkspaceForUser(user.id, body.ownerWorkspaceId);
    const idempotency = needIdempotency({
      userId: user.id,
      workspaceId: activeMembership.workspace.id,
      clientKey: request.headers.get("idempotency-key"),
      payload: body as NeedSubmission,
    });
    if (request.headers.has("idempotency-key") && !idempotency) {
      return NextResponse.json({ message: "شناسه درخواست معتبر نیست." }, { status: 400 });
    }

    try {
      if (idempotency) {
        const replay = await replayedNeedResponse(idempotency);
        if (replay) return replay;
      }
      const need = await dbCreateNeed(
        body as NeedSubmission,
        { userId: user.id, workspaceId: activeMembership.workspace.id },
        idempotency ? { idempotency } : undefined,
      );
      scheduleSecurityActivity(request, "need_submitted", { userId: user.id, target: need.slug, status: 201 });
      return NextResponse.json({ ok: true, slug: need.slug, message: "نیاز ثبت شد و برای بررسی ارسال شد." }, { status: 201 });
    } catch (error) {
      if (idempotency && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const replay = await replayedNeedResponse(idempotency);
        if (replay) return replay;
      }
      throw error;
    }
  });

  });
}
