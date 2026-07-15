import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

type VerificationState = "not_started" | "pending" | "verified" | "rejected";

function normalizeVerificationState(input?: {
  verification?: string | null;
  status?: string | null;
} | null): VerificationState {
  const verification = String(input?.verification ?? "").toLowerCase();
  const status = String(input?.status ?? "").toLowerCase();
  if (verification === "verified" && ["approved", "active", "verified"].includes(status)) {
    return "verified";
  }
  if (["rejected", "declined"].includes(verification) || ["rejected", "declined"].includes(status)) {
    return "rejected";
  }
  if (["pending", "pending_review", "in_review"].includes(verification) || ["pending", "pending_review", "in_review"].includes(status)) {
    return "pending";
  }
  return "not_started";
}

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(data, { ...init, headers });
}

async function verificationSnapshot(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      username: true,
      role: true,
      city: true,
      emailVerifiedAt: true,
      phoneVerifiedAt: true,
      creator: {
        select: {
          status: true,
          verification: true,
          updatedAt: true,
        },
      },
    },
  });
  if (!user) return null;

  const missing: string[] = [];
  if (!user.name?.trim()) missing.push("نام");
  if (!user.city?.trim()) missing.push("استان و شهر");
  if (!user.phoneVerifiedAt) missing.push("تأیید شماره موبایل");
  if (!user.emailVerifiedAt) missing.push("تأیید ایمیل");

  return {
    user,
    state: normalizeVerificationState(user.creator),
    missing,
  };
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  }
  const snapshot = await verificationSnapshot(userId);
  if (!snapshot) {
    return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  }
  return privateJson({
    ok: true,
    state: snapshot.state,
    missing: snapshot.missing,
    updatedAt: snapshot.user.creator?.updatedAt?.toISOString() ?? null,
  });
}

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  }
  const limited = await authenticatedWriteRateLimit("creator-verification", userId, { limit: 5 });
  if (limited) return limited;

  const snapshot = await verificationSnapshot(userId);
  if (!snapshot) {
    return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  }
  if (snapshot.state === "verified") {
    return privateJson({ ok: true, state: "verified", missing: [], message: "احراز سازنده قبلاً تأیید شده است." });
  }
  if (snapshot.state === "pending") {
    return privateJson({ ok: true, state: "pending", missing: [], message: "درخواست احراز در حال بررسی است." });
  }
  if (snapshot.missing.length) {
    return privateJson(
      {
        ok: false,
        code: "PROFILE_REQUIREMENTS_MISSING",
        title: "اطلاعات حساب کامل نیست",
        message: `برای ارسال درخواست، این موارد را کامل کن: ${snapshot.missing.join("، ")}.`,
        missing: snapshot.missing,
      },
      { status: 409 },
    );
  }

  const brandName = snapshot.user.name?.trim() || snapshot.user.username?.trim() || "سازنده رواج";
  const metadata = {
    requestedAt: new Date().toISOString(),
    source: "account-dashboard",
  } as Prisma.InputJsonValue;

  await prisma.$transaction(async (tx) => {
    if (snapshot.user.role !== "maker" && snapshot.user.role !== "both") {
      await tx.user.update({
        where: { id: userId },
        data: { role: snapshot.user.role === "explorer" ? "both" : "maker" },
      });
    }
    await tx.creator.upsert({
      where: { userId },
      create: {
        userId,
        brandName,
        status: "pending_review",
        verification: "pending",
        metadata,
      },
      update: {
        brandName,
        status: "pending_review",
        verification: "pending",
        metadata,
      },
    });
  });

  return privateJson({
    ok: true,
    state: "pending",
    missing: [],
    message: "درخواست احراز برای بررسی ارسال شد.",
  });
}
