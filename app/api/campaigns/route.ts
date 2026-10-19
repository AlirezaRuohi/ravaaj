import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { dbCreateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { reassignUserManagedMediaOwnerFromValue } from "@/lib/admin/media-management";
import { resolveContentWorkspaceForUser } from "@/lib/workspaces/service";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return withApiErrors("app/api/campaigns/route.ts:POST", "ثبت همراهی", async () => {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "برای ثبت همراهی ابتدا وارد شو." }, { status: 401 });
    const limit = await consumeRateLimit({ namespace: "campaign-create", identifier: user.id, limit: 8, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

    const body = (await request.json().catch(() => null)) as Partial<CampaignSubmission>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات فرم معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });

    const activeMembership = await resolveContentWorkspaceForUser(user.id, body.ownerWorkspaceId);
    const activeWorkspace = activeMembership.workspace;
    const publisher = await resolvePublisherIdentity(activeWorkspace.id);
    try {
      const campaign = await dbCreateCampaign(body as CampaignSubmission, { id: user.id, name: publisher.displayName, workspaceId: activeWorkspace.id, workspaceName: publisher.displayName });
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
      throw error;
    }
  });
}
