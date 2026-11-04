import { WorkspaceType } from "@prisma/client";
import { notFound } from "next/navigation";
import CampaignManagementPageClient from "./CampaignManagementPageClient";
import type { MyCampaign } from "../../_components/CampaignsDashboardPanel";
import { getSessionUserId } from "@/lib/auth/session";
import { getCreatorCampaignDashboardItems } from "@/lib/data/my-campaigns";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ workspace?: string | string[] }>;
};

export default async function CreatorCampaignManagementPage({ params, searchParams }: PageProps) {
  const [{ slug }, query, userId] = await Promise.all([params, searchParams, getSessionUserId()]);
  if (!userId || !slug?.trim()) notFound();

  const requestedWorkspace = Array.isArray(query.workspace) ? query.workspace[0] : query.workspace;
  const workspaceId = requestedWorkspace?.trim() || "";
  const membership = workspaceId
    ? await getWorkspaceMembership(userId, workspaceId)
    : await getActiveWorkspaceForUser(userId);

  if (
    !membership ||
    membership.status !== "active" ||
    membership.workspace.status !== "active" ||
    !canManageWorkspaceContent(membership.role)
  ) {
    notFound();
  }

  const [campaign] = await getCreatorCampaignDashboardItems(userId, {
    slug,
    take: 1,
    workspaceId: membership.workspace.id,
    includeLegacyUserOwned: membership.workspace.type === WorkspaceType.personal,
  });

  if (!campaign) notFound();

  return (
    <CampaignManagementPageClient
      campaign={campaign as unknown as MyCampaign}
      workspaceId={workspaceId}
    />
  );
}
