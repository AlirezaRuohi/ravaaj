import { scheduleSecurityActivity } from "@/lib/observability/security-activity";
import { prisma } from "@/lib/db/prisma";
import { isUniqueSubmissionError, readSubmissionReceipt, submissionReplay } from "@/lib/http/submission-idempotency";
import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { dbCreateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { reassignUserManagedMediaOwnerFromValue } from "@/lib/media/records";
import { resolveContentWorkspaceForUser } from "@/lib/workspaces/service";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  return withApiErrors("app/api/campaigns/route.ts:POST", "ثبت همراهی", async () => {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "برای ثبت همراهی ابتدا وارد شو." }, { status: 401 });
    const limit = await consumeRateLimit({ namespace: "campaign-create", identifier: user.id, limit: 8, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

    const bodyResult = await readBoundedJsonObject(request, 128 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value as Partial<CampaignSubmission>;

    const activeMembership = await resolveContentWorkspaceForUser(user.id, body.ownerWorkspaceId);
    const activeWorkspace = activeMembership.workspace;
    const publisher = await resolvePublisherIdentity(activeWorkspace.id);
    const parsedReceipt = readSubmissionReceipt(request, ["campaign", user.id, activeWorkspace.id], body);
    if (parsedReceipt.error) return parsedReceipt.error;
    const receipt = parsedReceipt.receipt;
    const saved = (slug: string, status: number) => NextResponse.json({
      ok: true, slug, message: "همراهی ثبت شد و برای بررسی ارسال شد.",
    }, { status });
    const replay = async () => {
      if (!receipt) return null;
      const row = await prisma.campaign.findUnique({
        where: { submissionKey: receipt.submissionKey },
        select: { submissionPayloadHash: true, slug: true },
      });
      return row ? submissionReplay(receipt, row, (value) => saved(value.slug, 200)) : null;
    };
    const previous = await replay();
    if (previous) return previous;
    try {
      const campaign = await dbCreateCampaign(body as CampaignSubmission, { id: user.id, name: publisher.displayName, workspaceId: activeWorkspace.id, workspaceName: publisher.displayName }, receipt);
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
      scheduleSecurityActivity(request, "campaign_submitted", { userId: user.id, target: campaign.slug, status: 201 });
      return saved(campaign.slug, 201);
    } catch (error) {
      if (receipt && isUniqueSubmissionError(error)) {
        const concurrent = await replay();
        if (concurrent) return concurrent;
      }
      throw error;
    }
  });

  });
}

