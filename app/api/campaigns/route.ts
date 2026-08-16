import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { dbCreateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { reassignUserManagedMediaOwnerFromValue } from "@/lib/admin/media-management";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "برای ثبت همراهی ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "campaign-create", identifier: user.id, limit: 8, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const activeMembership = await getActiveWorkspaceForUser(user.id);
  if (!canManageWorkspaceContent(activeMembership.role)) {
    return NextResponse.json({ message: "در این حساب اجازه ساخت همراهی نداری." }, { status: 403 });
  }
  const activeWorkspace = activeMembership.workspace;
  const creator = await prisma.creator.findFirst({
    where: { OR: [{ workspaceId: activeWorkspace.id }, ...(activeWorkspace.type === WorkspaceType.personal ? [{ workspaceId: null, userId: user.id }] : [])] },
    select: { verification: true, status: true },
  });
  const creatorVerified = creator?.verification === "verified" && ["approved", "active", "verified"].includes(creator.status);
  if (!creatorVerified) {
    return NextResponse.json(
      {
        code: "CREATOR_VERIFICATION_REQUIRED",
        message: creator?.verification === "pending" || creator?.status === "pending_review"
          ? "درخواست احراز سازنده هنوز در حال بررسی است. بعد از تأیید می‌توانی همراهی مالی ثبت کنی."
          : "برای ثبت همراهی مالی، ابتدا از تنظیمات حساب درخواست احراز سازنده را ارسال کن.",
      },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as Partial<CampaignSubmission>;
  try {
    const campaign = await dbCreateCampaign(body as CampaignSubmission, { id: user.id, name: user.name, workspaceId: activeWorkspace.id, workspaceName: activeWorkspace.displayName });
    try {
      await reassignUserManagedMediaOwnerFromValue({
        value: body,
        userId: user.id,
        ownerType: "campaign",
        ownerId: campaign.id,
      });
    } catch (mediaOwnerError) {
      console.error("Campaign media ownership reassignment failed", mediaOwnerError);
    }
    return NextResponse.json({ ok: true, slug: campaign.slug, message: "همراهی ثبت شد و برای بررسی ارسال شد." }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "ثبت همراهی ناموفق بود." }, { status: 400 });
  }
}
