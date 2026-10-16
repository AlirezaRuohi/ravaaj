import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { dbCreateNeed, dbListNeeds, dbListNeedsForWorkspace, deriveNeedSolutionStatuses, type NeedSubmission } from "@/lib/data/needs";
import { listRankedNeeds } from "@/lib/data/ranking";
import { getCurrentUser } from "@/lib/auth/session";
import { getEntityStatesForSlugs, type InteractionState } from "@/lib/data/interactions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { tryGetActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { resolveContentWorkspaceForUser } from "@/lib/workspaces/service";
import { resolvePublisherIdentities, toPublicPublisherSummary } from "@/lib/public-profiles/publisher-identity";
import { prisma } from "@/lib/db/prisma";
import { logServerError } from "@/lib/observability/safe-log";
import { readPreviewPublicMirror } from "@/lib/data/preview-public-mirror";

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
      const url = new URL(request.url);
      const user = await getCurrentUser();
      const includeMine = url.searchParams.get("includeMine") === "1" && Boolean(user);
      // The listing itself is drift-tolerant (`listNeedsWithSchemaCompatibility`),
      // so a missing workspace table must only cost the "mine" enrichment — not the
      // whole public list.
      const activeMembership = user && includeMine ? await tryGetActiveWorkspaceForUser(user.id) : null;
      const [baseRows, activeWorkspaceRows] = await Promise.all([
        dbListNeeds({
          viewerUserId: user?.id,
          includeOwnerNonPublic: Boolean(includeMine && activeMembership?.workspace.type === "personal"),
        }),
        activeMembership && includeMine && activeMembership.workspace.type === "organization"
          ? dbListNeedsForWorkspace(activeMembership.workspace.id)
          : Promise.resolve([]),
      ]);
      const rows = [...new Map([...baseRows, ...activeWorkspaceRows]
        .filter((row) => row.status !== "removed")
        .map((row) => [row.id, row] as const)).values()];

      // Ranking, viewer reactions and solution labels improve the cards, but none
      // of them is authoritative enough to turn a healthy needs table into a 500.
      const rankingResult = await Promise.allSettled([listRankedNeeds()]);
      const ranking = rankingResult[0].status === "fulfilled" ? rankingResult[0].value : [];
      const degradedReasons: string[] = [];
      if (rankingResult[0].status === "rejected") {
        degradedReasons.push("ranking");
        console.error("[needs:list] ranking enrichment failed", rankingResult[0].reason);
      }

      const rankBySlug = new Map<string, { slug: string; rank: number; score: number }>(
        ranking.map((item) => [item.slug, item]),
      );
      const isOwnerOnly = (row: (typeof rows)[number]) => {
        const meta = (row.metadata ?? {}) as Record<string, unknown>;
        const isPublic = ["approved", "published"].includes(String(row.status)) && meta.allowPublic !== false;
        const ownedByActiveWorkspace = Boolean(activeMembership && row.ownerWorkspaceId === activeMembership.workspace.id);
        const legacyPersonalOwner = Boolean(activeMembership?.workspace.type === "personal" && user && !row.ownerWorkspaceId && row.authorUserId === user.id);
        return Boolean((ownedByActiveWorkspace || legacyPersonalOwner) && !isPublic);
      };
      const sortedRows = [...rows].sort((a, b) => {
        const ownerPriority = Number(isOwnerOnly(b)) - Number(isOwnerOnly(a));
        if (ownerPriority) return ownerPriority;
        const rankA = rankBySlug.get(a.slug)?.rank;
        const rankB = rankBySlug.get(b.slug)?.rank;
        if (rankA != null || rankB != null) return (rankA ?? 999_999) - (rankB ?? 999_999);
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      const [interactionResult, solutionResult, publisherResult] = await Promise.allSettled([
        user
          ? getEntityStatesForSlugs(user.id, "need", sortedRows.map((row) => row.slug))
          : Promise.resolve({} as Record<string, InteractionState>),
        deriveNeedSolutionStatuses(sortedRows),
        resolvePublisherIdentities(
          sortedRows
            .map((row) => row.ownerWorkspaceId)
            .filter((id): id is string => Boolean(id)),
        ),
      ]);
      const interactionStates: Record<string, InteractionState> = interactionResult.status === "fulfilled" ? interactionResult.value : {};
      const solutionStatuses = solutionResult.status === "fulfilled" ? solutionResult.value : new Map<string, "بدون راه‌حل">();
      const publisherIdentities = publisherResult.status === "fulfilled" ? publisherResult.value : new Map();
      if (interactionResult.status === "rejected") {
        degradedReasons.push("viewer_interactions");
        console.error("[needs:list] viewer interaction enrichment failed", interactionResult.reason);
      }
      if (solutionResult.status === "rejected") {
        degradedReasons.push("solution_status");
        console.error("[needs:list] solution enrichment failed", solutionResult.reason);
      }
      if (publisherResult.status === "rejected") {
        degradedReasons.push("publisher_identity");
        console.error("[needs:list] publisher identity enrichment failed closed", publisherResult.reason);
      }

      const needs = sortedRows.map((n) => {
        const meta = (n.metadata ?? {}) as Record<string, unknown>;
        const solutionStatus = solutionStatuses.get(n.slug) ?? "بدون راه‌حل";
        return {
          slug: n.slug,
          title: n.title,
          description: n.description,
          summary: typeof meta.summary === "string" ? meta.summary : typeof meta.subtitle === "string" ? meta.subtitle : null,
          category: n.category ?? null,
          cover: (typeof meta.coverImage === "string" && meta.coverImage) || (typeof meta.cover === "string" && meta.cover) || (typeof meta.image === "string" && meta.image) || null,
          supportCount: n.wantsCount,
          readyCount: n.testersCount,
          collectedAmount: n.collectedAmount,
          hasSolution: solutionStatus !== "بدون راه‌حل",
          hasRelatedProduct: solutionStatus === "محصول مرتبط دارد",
          solutionStatus,
          createdAt: n.createdAt.toISOString(),
          rank: rankBySlug.get(n.slug)?.rank ?? null,
          rankScore: rankBySlug.get(n.slug)?.score ?? 0,
          supported: interactionStates[n.slug]?.support ?? false,
          loggedIn: Boolean(user),
          reviewStatus: n.status,
          isOwner: Boolean(activeMembership && (n.ownerWorkspaceId === activeMembership.workspace.id || (activeMembership.workspace.type === "personal" && !n.ownerWorkspaceId && user && n.authorUserId === user.id))),
          visibility: ["approved", "published"].includes(String(n.status)) && meta.allowPublic !== false ? "public" : "owner_only",
          publisher: n.ownerWorkspaceId && publisherIdentities.get(n.ownerWorkspaceId)
            ? toPublicPublisherSummary(publisherIdentities.get(n.ownerWorkspaceId)!)
            : null,
        };
      });
      const snapshot = await readPreviewPublicMirror<{ needs: typeof needs }>("needs");
      const publicMirror = (snapshot?.needs ?? []).filter((n) => n.visibility === "public"
        && !needs.some((local) => local.slug === n.slug))
        .map((n) => ({ ...n, isOwner: false, supported: false, loggedIn: Boolean(user) }));
      return NextResponse.json(
        { needs: [...needs, ...publicMirror], degraded: degradedReasons.length > 0, degradedReasons },
        { headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
      );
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
  return withApiErrors("app/api/needs/route.ts:POST", "ثبت نیاز", async () => {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "برای ثبت نیاز ابتدا وارد شو." }, { status: 401 });
    const limit = await consumeRateLimit({ namespace: "need-create", identifier: user.id, limit: 12, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

    const body = (await request.json().catch(() => null)) as Partial<NeedSubmission>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات فرم معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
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
    const textFields = { title: "عنوان", summary: "توضیح کوتاه", category: "دسته‌بندی", problem: "صورت مسئله", description: "شرح نیاز", solution: "راه‌حل پیشنهادی" };
    const invalidField = Object.entries(textFields).find(([key]) => {
      const value = (body as Record<string, unknown>)[key];
      return value !== undefined && value !== null && typeof value !== "string";
    });
    if (invalidField) return NextResponse.json({ message: invalidField[1] + " باید به‌صورت متن وارد شود." }, { status: 400 });
    const isIdea = body.contentKind === "idea";
    const missingBase = !body.title?.trim() || !body.summary?.trim() || !body.category?.trim() || !body.problem?.trim() || !body.description?.trim();
    if (missingBase || (isIdea && !body.solution?.trim())) {
      const message = isIdea
        ? "عنوان، دسته‌بندی، مسئله و راه‌حل پیشنهادی ایده را کامل کن."
        : "عنوان، توضیح کوتاه، دسته‌بندی، صورت مسئله و زمینه و تجربه آن را وارد کن.";
      return NextResponse.json({ message }, { status: 400 });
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
      return NextResponse.json({ ok: true, slug: need.slug, message: "نیاز ثبت شد و برای بررسی ارسال شد." }, { status: 201 });
    } catch (error) {
      if (idempotency && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const replay = await replayedNeedResponse(idempotency);
        if (replay) return replay;
      }
      throw error;
    }
  });
}
