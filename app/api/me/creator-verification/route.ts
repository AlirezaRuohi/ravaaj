import { NextResponse } from "next/server";
import { Prisma, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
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

async function verificationSnapshot(userId: string) {
  const membership = await getActiveWorkspaceForUser(userId);
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspace.id },
    include: { organization: true, creatorProfile: true },
  });
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, username: true, role: true, city: true, emailVerifiedAt: true, phoneVerifiedAt: true },
  });
  if (!user || !workspace) return null;

  const legacyCreator = workspace.type === WorkspaceType.personal && !workspace.creatorProfile
    ? await prisma.creator.findUnique({ where: { userId }, select: { status: true, verification: true, updatedAt: true } })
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

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const snapshot = await verificationSnapshot(userId);
  if (!snapshot) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  return privateJson({
    ok: true,
    workspace: { id: snapshot.workspace.id, displayName: snapshot.workspace.displayName, type: snapshot.workspace.type },
    state: snapshot.state,
    missing: snapshot.missing,
    updatedAt: snapshot.creator?.updatedAt?.toISOString() ?? null,
  });
}

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("creator-verification", userId, { limit: 5 });
  if (limited) return limited;

  const snapshot = await verificationSnapshot(userId);
  if (!snapshot) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  if (!canManageWorkspaceContent(snapshot.membership.role)) {
    return privateJson({ ok: false, message: "در این حساب اجازه ارسال درخواست احراز نداری." }, { status: 403 });
  }
  if (snapshot.state === "verified") return privateJson({ ok: true, state: "verified", missing: [], message: "احراز این حساب قبلاً تأیید شده است." });
  if (snapshot.state === "pending") return privateJson({ ok: true, state: "pending", missing: [], message: "درخواست احراز این حساب در حال بررسی است." });
  if (snapshot.missing.length) {
    return privateJson({
      ok: false,
      code: "PROFILE_REQUIREMENTS_MISSING",
      title: "اطلاعات حساب کامل نیست",
      message: `برای ارسال درخواست، این موارد را کامل کن: ${snapshot.missing.join("، ")}.`,
      missing: snapshot.missing,
    }, { status: 409 });
  }

  const brandName = snapshot.workspace.displayName.trim() || snapshot.user.name?.trim() || snapshot.user.username?.trim() || "سازنده رواج";
  const metadata = {
    requestedAt: new Date().toISOString(),
    requestedByUserId: userId,
    workspaceId: snapshot.workspace.id,
    workspaceType: snapshot.workspace.type,
    source: "account-dashboard",
  } as Prisma.InputJsonValue;

  await prisma.$transaction(async (tx) => {
    if (snapshot.user.role !== "maker" && snapshot.user.role !== "both") {
      await tx.user.update({ where: { id: userId }, data: { role: snapshot.user.role === "explorer" ? "both" : "maker" } });
    }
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
