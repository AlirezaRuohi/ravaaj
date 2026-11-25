import { NextResponse } from "next/server";
import { Prisma, VerificationStatus, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { creatorSettlementAccount } from "@/lib/campaign-settlement";
import {
  getActiveWorkspaceForUser,
  withWorkspaceSchemaFallback,
  workspaceSchemaPendingResponse,
  WORKSPACE_SCHEMA_PENDING_CODE,
} from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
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

/** Both ownership models answer with the same body shape. */
function settlementSubmissionResponse(input: {
  iban: string;
  accountHolderName: string;
  status: string;
  disabledCampaigns: number;
  degraded?: boolean;
}) {
  const baseMessage = input.status === "verified" ? "شماره شبا بدون تغییر باقی ماند." : "شماره شبا برای بررسی ثبت شد.";
  return privateJson({
    ok: true,
    iban: input.iban,
    settlementIban: input.iban,
    maskedIban: maskIban(input.iban),
    status: input.status,
    settlementIbanStatus: input.status,
    accountHolderName: input.accountHolderName,
    disabledCampaigns: input.disabledCampaigns,
    ...(input.degraded ? { degraded: true, code: WORKSPACE_SCHEMA_PENDING_CODE } : {}),
    message: input.disabledCampaigns > 0
      ? `${baseMessage} دریافت وجه ${input.disabledCampaigns.toLocaleString("fa-IR")} همراهی فعال تا تأیید دوباره حساب تسویه متوقف شد.`
      : baseMessage,
  });
}

/** Serializes this settlement change against every campaign it can suspend. */
async function lockCampaignsAffectedBySettlement(tx: Prisma.TransactionClient, owner: Prisma.CampaignWhereInput) {
  const campaigns = await tx.campaign.findMany({
    where: { ...owner, lifecycleStatus: "active", paymentEnabled: true },
    select: { id: true, metadata: true },
    orderBy: { id: "asc" },
  });
  for (const campaign of campaigns) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaign.id}`}))`;
  }
  return campaigns;
}

async function suspendCampaignPayments(
  tx: Prisma.TransactionClient,
  campaigns: { id: string; metadata: Prisma.JsonValue }[],
  now: Date,
) {
  let disabledCampaigns = 0;
  for (const campaign of campaigns) {
    const changed = await tx.campaign.updateMany({
      where: { id: campaign.id, lifecycleStatus: "active", paymentEnabled: true },
      data: {
        paymentEnabled: false,
        metadata: {
          ...asRecord(campaign.metadata),
          paymentBlockedBySettlement: true,
          paymentBlockedReason: "settlement_account_pending",
          paymentBlockedAt: now.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
    disabledCampaigns += changed.count;
  }
  return disabledCampaigns;
}

async function activeFinanceContext(userId: string, workspaceId?: string) {
  const membership = workspaceId
    ? await getWorkspaceMembership(userId, workspaceId)
    : await getActiveWorkspaceForUser(userId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active" || !canManageWorkspaceFinance(membership.role)) return { membership, forbidden: true as const };
  const workspace = await prisma.workspace.findUnique({
    where: { id: membership.workspace.id },
    include: { organization: true, creatorProfile: true },
  });
  if (!workspace) throw new Error("WORKSPACE_NOT_FOUND");
  return { membership, workspace, forbidden: false as const };
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const workspaceId = new URL(request.url).searchParams.get("workspaceId")?.trim();
  return withWorkspaceSchemaFallback(
    "me:settlement-account",
    () => readWorkspaceSettlement(userId, workspaceId),
    () => workspaceId ? workspaceSchemaPendingResponse() : readLegacySettlement(userId),
  );
}

async function readWorkspaceSettlement(userId: string, workspaceId?: string) {
  const context = await activeFinanceContext(userId, workspaceId);
  if (context.forbidden) return privateJson({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });

  const account = await prisma.payoutAccount.findFirst({
    where: { workspaceId: context.workspace.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  if (workspaceId) {
    return privateJson({ ok: true, workspaceId, maskedIban: maskIban(account?.iban ?? ""), status: account?.status ?? "unverified" });
  }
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

/**
 * Before `payout_accounts` existed, the settlement account was three keys on
 * `creators.metadata`, and the workspace migration backfills the new table from
 * exactly those keys. Reading and writing them while the migration is pending is
 * therefore not a stopgap: nothing entered here is lost once the tables land.
 */
async function readLegacySettlement(userId: string) {
  const creator = await prisma.creator.findUnique({
    where: { userId },
    select: { metadata: true, verification: true, status: true },
  });
  const settlement = creatorSettlementAccount(creator?.metadata);
  const accountHolderName = String(asRecord(creator?.metadata).settlementAccountHolderName ?? "").trim();
  return privateJson({
    ok: true,
    workspaceId: null,
    iban: settlement.iban,
    settlementIban: settlement.iban,
    maskedIban: maskIban(settlement.iban),
    status: settlement.status,
    settlementIbanStatus: settlement.status,
    accountHolderName,
    creatorVerified: creator?.verification === "verified" && ["approved", "active", "verified"].includes(String(creator.status)),
    degraded: true,
    code: WORKSPACE_SCHEMA_PENDING_CODE,
  });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("settlement-account", userId, { limit: 8 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, 4 * 1024);
  if (!bodyResult.ok) return privateJson({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (Object.keys(body).some((key) => key !== "iban" && key !== "accountHolderName")) {
    return privateJson({ ok: false, message: "درخواست حساب تسویه شامل فیلد ناشناخته است." }, { status: 400 });
  }
  if (typeof body.iban !== "string" || typeof body.accountHolderName !== "string") {
    return privateJson({ ok: false, message: "اطلاعات صاحب حساب و شماره شبا معتبر نیست." }, { status: 400 });
  }
  const iban = normalizeIranIban(body.iban);
  const accountHolderName = body.accountHolderName.replace(/\s+/g, " ").trim();

  if (!isValidIranIban(iban)) return privateJson({ ok: false, message: "شماره شبای معتبر ۲۶ کاراکتری وارد کن." }, { status: 400 });
  if (!isValidTextInput(accountHolderName, { min: 3, max: 120 }) || /\d/u.test(accountHolderName)) {
    return privateJson({ ok: false, message: "نام صاحب حساب باید بین ۳ تا ۱۲۰ نویسه و بدون عدد باشد." }, { status: 400 });
  }

  return withWorkspaceSchemaFallback(
    "me:settlement-account",
    () => writeWorkspaceSettlement({ userId, iban, accountHolderName }),
    () => writeLegacySettlement({ userId, iban, accountHolderName }),
  );
}

async function writeWorkspaceSettlement(input: { userId: string; iban: string; accountHolderName: string }) {
  const { userId, iban, accountHolderName } = input;
  const context = await activeFinanceContext(userId);
  if (context.forbidden) return privateJson({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const activeCampaigns = await lockCampaignsAffectedBySettlement(tx, {
      OR: [{ ownerWorkspaceId: context.workspace.id }, ...(context.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])],
    });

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

    const disabledCampaigns = account.status === VerificationStatus.verified
      ? 0
      : await suspendCampaignPayments(tx, activeCampaigns, now);
    return { disabledCampaigns, status: account.status as string };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  return settlementSubmissionResponse({ iban, accountHolderName, status: result.status, disabledCampaigns: result.disabledCampaigns });
}

async function writeLegacySettlement(input: { userId: string; iban: string; accountHolderName: string }) {
  const { userId, iban, accountHolderName } = input;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true } });
  if (!user) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const activeCampaigns = await lockCampaignsAffectedBySettlement(tx, { creatorId: userId });

    const current = await tx.creator.findUnique({ where: { userId }, select: { metadata: true } });
    const metadata = asRecord(current?.metadata);
    const unchangedVerified = normalizeIranIban(metadata.settlementIban) === iban
      && String(metadata.settlementAccountHolderName ?? "").trim() === accountHolderName
      && String(metadata.settlementIbanStatus ?? "").trim().toLowerCase() === "verified";
    const nextStatus = unchangedVerified ? "verified" : "pending";
    const nextMetadata = {
      ...metadata,
      settlementIban: iban,
      settlementAccountHolderName: accountHolderName,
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

    const disabledCampaigns = nextStatus === "verified" ? 0 : await suspendCampaignPayments(tx, activeCampaigns, now);
    return { disabledCampaigns, status: nextStatus };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  return settlementSubmissionResponse({ iban, accountHolderName, status: result.status, disabledCampaigns: result.disabledCampaigns, degraded: true });
}
