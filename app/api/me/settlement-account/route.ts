import { NextResponse } from "next/server";
import { Prisma, VerificationStatus, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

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

async function activeFinanceContext(userId: string) {
  const membership = await getActiveWorkspaceForUser(userId);
  if (!canManageWorkspaceFinance(membership.role)) return { membership, forbidden: true as const };
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspace.id },
    include: { organization: true, creatorProfile: true },
  });
  if (!workspace) throw new Error("WORKSPACE_NOT_FOUND");
  return { membership, workspace, forbidden: false as const };
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const context = await activeFinanceContext(userId);
  if (context.forbidden) return privateJson({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });

  const account = await prisma.payoutAccount.findFirst({
    where: { workspaceId: context.workspace.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  const creator = context.workspace.creatorProfile ?? (context.workspace.type === WorkspaceType.personal
    ? await prisma.creator.findUnique({ where: { userId }, select: { verification: true, status: true } })
    : null);
  return privateJson({
    ok: true,
    workspaceId: context.workspace.id,
    iban: account?.iban ?? "",
    settlementIban: account?.iban ?? "",
    maskedIban: maskIban(account?.iban ?? ""),
    status: account?.status ?? "unverified",
    settlementIbanStatus: account?.status ?? "unverified",
    accountHolderName: account?.holderName ?? "",
    creatorVerified: creator?.verification === "verified" && ["approved", "active", "verified"].includes(String(creator.status)),
  });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("settlement-account", userId, { limit: 8 });
  if (limited) return limited;
  const context = await activeFinanceContext(userId);
  if (context.forbidden) return privateJson({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });

  const body = await request.json().catch(() => ({})) as { iban?: string; accountHolderName?: string };
  const iban = normalizeIranIban(body.iban);
  const accountHolderName = String(body.accountHolderName ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (!isValidIranIban(iban)) return privateJson({ ok: false, message: "شماره شبای معتبر ۲۶ کاراکتری وارد کن." }, { status: 400 });
  if (accountHolderName.length < 3 || /\d/.test(accountHolderName)) return privateJson({ ok: false, message: "نام صاحب حساب را کامل و بدون عدد وارد کن." }, { status: 400 });

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const activeCampaigns = await tx.campaign.findMany({
      where: {
        OR: [{ ownerWorkspaceId: context.workspace.id }, ...(context.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])],
        lifecycleStatus: "active",
        paymentEnabled: true,
      },
      select: { id: true, metadata: true },
      orderBy: { id: "asc" },
    });
    for (const campaign of activeCampaigns) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaign.id}`}))`;
    }

    const existing = await tx.payoutAccount.findUnique({
      where: { workspaceId_iban: { workspaceId: context.workspace.id, iban } },
    });
    const unchangedVerified = existing?.status === VerificationStatus.verified && existing.holderName === accountHolderName;
    const nextStatus = unchangedVerified ? VerificationStatus.verified : VerificationStatus.pending;

    await tx.payoutAccount.updateMany({ where: { workspaceId: context.workspace.id, isDefault: true }, data: { isDefault: false } });
    const account = existing
      ? await tx.payoutAccount.update({
          where: { id: existing.id },
          data: {
            holderName: accountHolderName,
            holderType: context.workspace.type === WorkspaceType.organization ? "company" : "person",
            isDefault: true,
            status: nextStatus,
            verifiedAt: nextStatus === VerificationStatus.verified ? existing.verifiedAt ?? now : null,
            metadata: { ...asRecord(existing.metadata), submittedAt: now.toISOString(), submittedByUserId: userId } as Prisma.InputJsonValue,
          },
        })
      : await tx.payoutAccount.create({
          data: {
            workspaceId: context.workspace.id,
            holderName: accountHolderName,
            holderType: context.workspace.type === WorkspaceType.organization ? "company" : "person",
            iban,
            isDefault: true,
            status: VerificationStatus.pending,
            metadata: { submittedAt: now.toISOString(), submittedByUserId: userId } as Prisma.InputJsonValue,
          },
        });

    let disabledCampaigns = 0;
    if (account.status !== VerificationStatus.verified) {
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
    return { disabledCampaigns, account };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  const baseMessage = result.account.status === VerificationStatus.verified ? "شماره شبا بدون تغییر باقی ماند." : "شماره شبا برای بررسی ثبت شد.";
  return privateJson({
    ok: true,
    iban,
    settlementIban: iban,
    maskedIban: maskIban(iban),
    status: result.account.status,
    settlementIbanStatus: result.account.status,
    accountHolderName,
    disabledCampaigns: result.disabledCampaigns,
    message: result.disabledCampaigns > 0
      ? `${baseMessage} دریافت وجه ${result.disabledCampaigns.toLocaleString("fa-IR")} همراهی فعال تا تأیید دوباره حساب تسویه متوقف شد.`
      : baseMessage,
  });
}
