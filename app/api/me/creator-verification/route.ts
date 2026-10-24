import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/http/api-errors";
import { assertWorkspaceContentAccess } from "@/lib/workspaces/service";
import { Prisma, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  getActiveWorkspaceForUser,
  withWorkspaceSchemaFallback,
  WORKSPACE_SCHEMA_PENDING_CODE,
} from "@/lib/workspaces/context";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

type VerificationState = "not_started" | "pending" | "verified" | "rejected";

function normalizeVerificationState(input?: { verification?: string | null; status?: string | null } | null): VerificationState {
  const verification = String(input?.verification ?? "").toLowerCase();
  const status = String(input?.status ?? "").toLowerCase();
  if (verification === "verified" && ["approved", "active", "verified"].includes(status)) return "verified";
  if (["rejected", "declined"].includes(verification) || ["rejected", "declined"].includes(status)) return "rejected";
  if (["pending", "pending_review", "in_review"].includes(verification) || ["pending", "pending_review", "in_review"].includes(status)) return "pending";
  return "not_started";
}

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(data, { ...init, headers });
}

function publicVerificationReviewReason(creator?: { metadata?: Prisma.JsonValue | null } | null): string | null {
  const metadata = creator?.metadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const reason = (metadata as Record<string, unknown>).verificationDecisionReason;
  return typeof reason === "string" ? reason.trim().slice(0, 600) || null : null;
}

async function verificationSnapshot(userId: string, requestedWorkspaceId?: string | null) {
  const membership = requestedWorkspaceId
    ? await assertWorkspaceContentAccess(userId, requestedWorkspaceId)
    : await getActiveWorkspaceForUser(userId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspace.id },
    include: { organization: true, creatorProfile: true },
  });
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, username: true, city: true, emailVerifiedAt: true, phoneVerifiedAt: true },
  });
  if (!user || !workspace) return null;

  const legacyCreator = workspace.type === WorkspaceType.personal && !workspace.creatorProfile
    ? await prisma.creator.findUnique({ where: { userId }, select: { status: true, verification: true, updatedAt: true, metadata: true } })
    : null;
  const creator = workspace.creatorProfile ?? legacyCreator;
  const missing: string[] = [];

  if (!user.phoneVerifiedAt) missing.push("تأیید شماره موبایل");
  if (!user.emailVerifiedAt) missing.push("تأیید ایمیل");
  if (workspace.type === WorkspaceType.personal) {
    if (!user.name?.trim()) missing.push("نام");
    if (!user.city?.trim()) missing.push("استان و شهر");
  } else {
    if (!workspace.displayName.trim()) missing.push("نام مجموعه");
    if (!workspace.organization?.organizationType) missing.push("نوع مجموعه");
    if (!workspace.organization?.city?.trim()) missing.push("شهر مجموعه");
  }

  return { user, workspace, membership, creator, state: normalizeVerificationState(creator), missing };
}

/**
 * Same question answered without the workspace tables. A personal account's
 * verification has always lived on `creators.userId`, so the settings card can
 * still show the real state — and still accept a submission — while the
 * workspace migration is pending, instead of pretending nothing was ever sent.
 */
async function legacyVerificationSnapshot(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, username: true, city: true, emailVerifiedAt: true, phoneVerifiedAt: true },
  });
  if (!user) return null;
  const creator = await prisma.creator.findUnique({
    where: { userId },
    select: { status: true, verification: true, updatedAt: true, metadata: true },
  });
  const missing: string[] = [];
  if (!user.phoneVerifiedAt) missing.push("تأیید شماره موبایل");
  if (!user.emailVerifiedAt) missing.push("تأیید ایمیل");
  if (!user.name?.trim()) missing.push("نام");
  if (!user.city?.trim()) missing.push("استان و شهر");
  return { user, creator, state: normalizeVerificationState(creator), missing };
}

export async function GET(request: Request) {
  return withApiErrors("me:creator-verification:GET", "دریافت وضعیت احراز سازنده", async () => {
    const userId = await getSessionUserId();
    if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
    const workspaceId = new URL(request.url).searchParams.get("workspaceId")?.trim() || null;
    return withWorkspaceSchemaFallback("me:creator-verification", async () => {
      const snapshot = await verificationSnapshot(userId, workspaceId);
      if (!snapshot) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
      return privateJson({
        ok: true,
        workspace: { id: snapshot.workspace.id, displayName: snapshot.workspace.displayName, type: snapshot.workspace.type },
        state: snapshot.state,
        missing: snapshot.missing,
        reviewReason: snapshot.state === "rejected" ? publicVerificationReviewReason(snapshot.creator) : null,
        updatedAt: snapshot.creator?.updatedAt?.toISOString() ?? null,
      });
    }, async () => {
      if (workspaceId) {
        return privateJson({
          ok: false,
          code: WORKSPACE_SCHEMA_PENDING_CODE,
          message: "وضعیت احراز هویت انتخاب‌شده موقتاً در دسترس نیست. دوباره تلاش کن.",
        }, { status: 503 });
      }
      const legacy = await legacyVerificationSnapshot(userId);
      if (!legacy) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
      return privateJson({
        ok: true,
        workspace: null,
        state: legacy.state,
        missing: legacy.missing,
        reviewReason: legacy.state === "rejected" ? publicVerificationReviewReason(legacy.creator) : null,
        updatedAt: legacy.creator?.updatedAt?.toISOString() ?? null,
        degraded: true,
        code: WORKSPACE_SCHEMA_PENDING_CODE,
      });
    });
  });
}

/** Replies that do not depend on which ownership model answered the request. */
function verificationGuardResponse(state: VerificationState, missing: string[]) {
  if (state === "verified") return privateJson({ ok: true, state: "verified", missing: [], message: "احراز این حساب قبلاً تأیید شده است." });
  if (state === "pending") return privateJson({ ok: true, state: "pending", missing: [], message: "درخواست احراز این حساب در حال بررسی است." });
  if (missing.length) {
    return privateJson({
      ok: false,
      code: "PROFILE_REQUIREMENTS_MISSING",
      title: "اطلاعات حساب کامل نیست",
      message: `برای ارسال درخواست، این موارد را کامل کن: ${missing.join("، ")}.`,
      missing,
    }, { status: 409 });
  }
  return null;
}

export async function POST(request: Request) {
  return withApiErrors("me:creator-verification:POST", "ارسال درخواست احراز سازنده", async () => {
    const userId = await getSessionUserId();
    if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
    const limited = await authenticatedWriteRateLimit("creator-verification", userId, { limit: 5 });
    if (limited) return limited;
    const body = await request.json().catch(() => null);
    const workspaceId = body && typeof body === "object" && !Array.isArray(body) && typeof body.workspaceId === "string"
      ? body.workspaceId.trim().slice(0, 160) || null
      : null;

    return withWorkspaceSchemaFallback(
      "me:creator-verification",
      () => submitWorkspaceVerification(userId, workspaceId),
      () => workspaceId
        ? privateJson({ ok: false, code: WORKSPACE_SCHEMA_PENDING_CODE, message: "احراز هویت انتخاب‌شده فعلاً در دسترس نیست." }, { status: 503 })
        : submitLegacyVerification(userId),
    );
  });
}

async function submitWorkspaceVerification(userId: string, workspaceId?: string | null) {
  const snapshot = await verificationSnapshot(userId, workspaceId);
  if (!snapshot) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  if (!canManageWorkspaceContent(snapshot.membership.role)) {
    return privateJson({ ok: false, message: "در این حساب اجازه ارسال درخواست احراز نداری." }, { status: 403 });
  }
  const guard = verificationGuardResponse(snapshot.state, snapshot.missing);
  if (guard) return guard;

  const brandName = snapshot.workspace.displayName.trim() || snapshot.user.name?.trim() || snapshot.user.username?.trim() || "حساب رواج";
  const metadata = {
    requestedAt: new Date().toISOString(),
    requestedByUserId: userId,
    workspaceId: snapshot.workspace.id,
    workspaceType: snapshot.workspace.type,
    source: "account-dashboard",
  } as Prisma.InputJsonValue;

  await prisma.$transaction(async (tx) => {
    if (snapshot.workspace.type === WorkspaceType.personal) {
      await tx.creator.updateMany({
        where: { userId, workspaceId: null },
        data: { workspaceId: snapshot.workspace.id },
      });
    }
    await tx.creator.upsert({
      where: { workspaceId: snapshot.workspace.id },
      create: {
        workspaceId: snapshot.workspace.id,
        userId: snapshot.workspace.type === WorkspaceType.personal ? userId : null,
        brandName,
        status: "pending_review",
        verification: "pending",
        metadata,
      },
      update: { brandName, status: "pending_review", verification: "pending", metadata },
    });
  });

  return privateJson({ ok: true, state: "pending", missing: [], message: "درخواست احراز این حساب برای بررسی ارسال شد." });
}

/**
 * The pre-workspace shape of the same write: one `creators` row keyed by
 * `userId`, with `workspaceId` left null. The workspace migration adopts exactly
 * those rows (`workspaceId = 'ws_personal_' || userId`), so a request sent
 * during the migration window is not lost once the tables land.
 */
async function submitLegacyVerification(userId: string) {
  const legacy = await legacyVerificationSnapshot(userId);
  if (!legacy) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  const guard = verificationGuardResponse(legacy.state, legacy.missing);
  if (guard) return guard;

  const brandName = legacy.user.name?.trim() || legacy.user.username?.trim() || "حساب رواج";
  await prisma.creator.upsert({
    where: { userId },
    create: { userId, brandName, status: "pending_review", verification: "pending" },
    update: { brandName, status: "pending_review", verification: "pending" },
  });
  return privateJson({
    ok: true,
    state: "pending",
    missing: [],
    degraded: true,
    code: WORKSPACE_SCHEMA_PENDING_CODE,
    message: "درخواست احراز این حساب برای بررسی ارسال شد.",
  });
}
