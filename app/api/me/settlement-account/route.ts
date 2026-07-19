import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";
import { creatorSettlementAccount } from "@/lib/campaign-settlement";

export const dynamic = "force-dynamic";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};
}

function maskIban(value: string) {
  if (!value) return "";
  return `${value.slice(0, 4)} •••• •••• •••• •••• ••${value.slice(-4)}`;
}

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  return NextResponse.json(data, { ...init, headers });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const creator = await prisma.creator.findUnique({
    where: { userId },
    select: { metadata: true, verification: true, status: true },
  });
  const settlement = creatorSettlementAccount(creator?.metadata);
  const { iban, status } = settlement;
  return privateJson({
    ok: true,
    iban,
    maskedIban: maskIban(iban),
    status,
    creatorVerified: creator?.verification === "verified" && ["approved", "active", "verified"].includes(String(creator.status)),
  });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("settlement-account", userId, { limit: 8 });
  if (limited) return limited;

  const body = await request.json().catch(() => ({})) as { iban?: string };
  const iban = normalizeIranIban(body.iban);
  if (!isValidIranIban(iban)) {
    return privateJson({ ok: false, message: "شماره شبای معتبر ۲۶ کاراکتری وارد کن." }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true } });
  if (!user) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const activeCampaigns = await tx.campaign.findMany({
      where: { creatorId: userId, lifecycleStatus: "active", paymentEnabled: true },
      select: { id: true, metadata: true },
      orderBy: { id: "asc" },
    });
    for (const campaign of activeCampaigns) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaign.id}`}))`;
    }

    const current = await tx.creator.findUnique({ where: { userId }, select: { metadata: true } });
    const metadata = asRecord(current?.metadata);
    const previousIban = normalizeIranIban(metadata.settlementIban);
    const previousStatus = String(metadata.settlementIbanStatus ?? "missing").trim().toLowerCase();
    const nextStatus = previousIban === iban && previousStatus === "verified" ? "verified" : "pending";
    const nextMetadata = {
      ...metadata,
      settlementIban: iban,
      settlementIbanStatus: nextStatus,
      settlementIbanSubmittedAt: now.toISOString(),
    } as Prisma.InputJsonValue;

    await tx.creator.upsert({
      where: { userId },
      create: {
        userId,
        brandName: user.name?.trim() || user.username?.trim() || "سازنده رواج",
        status: "pending_review",
        verification: "unverified",
        metadata: nextMetadata,
      },
      update: { metadata: nextMetadata },
    });

    let disabledCampaigns = 0;
    if (nextStatus !== "verified") {
      for (const campaign of activeCampaigns) {
        const campaignMetadata = asRecord(campaign.metadata);
        const changed = await tx.campaign.updateMany({
          where: { id: campaign.id, lifecycleStatus: "active", paymentEnabled: true },
          data: {
            paymentEnabled: false,
            metadata: {
              ...campaignMetadata,
              paymentBlockedBySettlement: true,
              paymentBlockedReason: "settlement_account_pending",
              paymentBlockedAt: now.toISOString(),
            } as Prisma.InputJsonValue,
          },
        });
        disabledCampaigns += changed.count;
      }
    }

    return { disabledCampaigns, nextStatus };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  const baseMessage = result.nextStatus === "verified"
    ? "شماره شبا بدون تغییر باقی ماند."
    : "شماره شبا برای بررسی ثبت شد.";
  return privateJson({
    ok: true,
    iban,
    maskedIban: maskIban(iban),
    status: result.nextStatus,
    disabledCampaigns: result.disabledCampaigns,
    message: result.disabledCampaigns > 0
      ? `${baseMessage} دریافت وجه ${result.disabledCampaigns.toLocaleString("fa-IR")} همراهی فعال تا تأیید دوباره حساب تسویه متوقف شد.`
      : baseMessage,
  });
}
