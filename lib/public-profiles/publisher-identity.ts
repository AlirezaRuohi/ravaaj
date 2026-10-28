import { WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";
import { resolveWorkspacePlusBadges } from "@/lib/public-profiles/plus-badge";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import { NEUTRAL_CREATOR_NAME, resolveCreatorDisplayIdentity } from "@/lib/public-profiles/creator-display";
import { resolveCreatorAvatar } from "@/lib/public-profiles/creator-avatar";

export type PublicPublisherIdentity = {
  workspaceId: string;
  displayName: string;
  image: string | null;
  profileHref: string | null;
  displayType: "person" | "organization";
  organizationType: string | null;
  headline: string | null;
  bio: string | null;
  publicLocation: string | null;
  websiteUrl: string | null;
  plusBadge: boolean;
};

const NEUTRAL_PUBLISHER_NAME = NEUTRAL_CREATOR_NAME;

export function toPublicPublisherSummary(identity: PublicPublisherIdentity): PublicPublisherSummary {
  return {
    displayName: identity.displayName,
    image: identity.image,
    profileHref: identity.profileHref,
    displayType: identity.displayType,
    organizationType: identity.organizationType,
    plusBadge: identity.plusBadge,
  };
}

export function legacyPublicPublisherSummary(input: {
  displayName?: string | null;
  image?: string | null;
  profileHref?: string | null;
  displayType?: "person" | "organization";
  organizationType?: string | null;
}): PublicPublisherSummary {
  return {
    displayName: clean(input.displayName) ?? NEUTRAL_PUBLISHER_NAME,
    image: normalizePublicAvatarRef(input.image),
    profileHref: clean(input.profileHref),
    displayType: input.displayType ?? "organization",
    organizationType: clean(input.organizationType),
    plusBadge: false,
  };
}

function clean(value: string | null | undefined) {
  return value?.trim() || null;
}

export async function resolvePublisherIdentities(
  workspaceIds: readonly string[],
): Promise<Map<string, PublicPublisherIdentity>> {
  const ids = [...new Set(workspaceIds.map((id) => id.trim()).filter(Boolean))];
  const result = new Map<string, PublicPublisherIdentity>();
  if (!ids.length) return result;

  const [workspaces, plusBadges] = await Promise.all([
    prisma.workspace.findMany({
      where: { id: { in: ids }, status: "active" },
      select: {
        id: true,
        type: true,
        displayName: true,
        slug: true,
        avatar: true,
        bio: true,
        websiteUrl: true,
        createdByUserId: true,
        organization: { select: { organizationType: true } },
        publicProfile: {
          select: {
            headline: true,
            publicLocation: true,
            visibility: true,
          },
        },
      },
    }),
    resolveWorkspacePlusBadges(ids),
  ]);

  const personalOwnerIds = [...new Set(
    workspaces
      .filter((workspace) => workspace.type === WorkspaceType.personal)
      .map((workspace) => workspace.createdByUserId)
      .filter((id): id is string => Boolean(id)),
  )];

  const personalOwners = personalOwnerIds.length
    ? await prisma.user.findMany({
        where: { id: { in: personalOwnerIds } },
        select: {
          id: true,
          username: true,
          name: true,
          avatar: true,
          publicProfile: {
            select: {
              displayName: true,
              avatarRef: true,
              followAccountIdentity: true,
              headline: true,
              bio: true,
              publicCity: true,
              websiteUrl: true,
              visibility: true,
            },
          },
        },
      })
    : [];
  const ownerById = new Map(personalOwners.map((owner) => [owner.id, owner]));

  for (const workspace of workspaces) {
    const plusBadge = plusBadges.get(workspace.id) === true;

    if (workspace.type === WorkspaceType.personal) {
      const owner = workspace.createdByUserId ? ownerById.get(workspace.createdByUserId) : null;
      const profile = owner?.publicProfile ?? null;
      const username = clean(owner?.username);
      const profileIsVisible = Boolean(profile && profile.visibility !== "private");
      const followsAccountIdentity = profile?.followAccountIdentity === true;
      const publicPersonName = profileIsVisible
        ? (followsAccountIdentity ? owner?.name : profile?.displayName)
        : null;
      const publicPersonIdentity = resolveCreatorDisplayIdentity(
        publicPersonName,
        profileIsVisible && username ? `/people/${encodeURIComponent(username)}` : null,
      );
      const workspaceIdentity = resolveCreatorDisplayIdentity(
        workspace.displayName,
        clean(workspace.slug) ? `/creators/${encodeURIComponent(workspace.slug)}` : null,
      );
      const displayIdentity = publicPersonIdentity.isComplete ? publicPersonIdentity : workspaceIdentity;
      const usePublicPerson = publicPersonIdentity.isComplete;
      result.set(workspace.id, {
        workspaceId: workspace.id,
        displayName: displayIdentity.name,
        image: resolveCreatorAvatar({
          identityComplete: displayIdentity.isComplete,
          personProfileVisible: profileIsVisible,
          followAccountIdentity: followsAccountIdentity,
          publicProfileAvatar: profile?.avatarRef,
          accountAvatar: owner?.avatar,
          workspaceAvatar: workspace.avatar,
        }),
        profileHref: displayIdentity.profileHref,
        displayType: "person",
        organizationType: null,
        headline: usePublicPerson ? clean(profile?.headline) : clean(workspace.publicProfile?.headline),
        bio: usePublicPerson ? clean(profile?.bio) : clean(workspace.bio),
        publicLocation: usePublicPerson ? clean(profile?.publicCity) : clean(workspace.publicProfile?.publicLocation),
        websiteUrl: usePublicPerson ? clean(profile?.websiteUrl) : clean(workspace.websiteUrl),
        plusBadge: displayIdentity.isComplete && plusBadge,
      });
      continue;
    }

    const displayIdentity = resolveCreatorDisplayIdentity(
      workspace.displayName,
      clean(workspace.slug) ? `/makers/${encodeURIComponent(workspace.slug)}` : null,
    );
    result.set(workspace.id, {
      workspaceId: workspace.id,
      displayName: displayIdentity.name,
      image: displayIdentity.isComplete ? normalizePublicAvatarRef(workspace.avatar) : null,
      profileHref: displayIdentity.profileHref,
      displayType: "organization",
      organizationType: workspace.organization?.organizationType ?? null,
      headline: clean(workspace.publicProfile?.headline),
      bio: clean(workspace.bio),
      publicLocation: clean(workspace.publicProfile?.publicLocation),
      websiteUrl: clean(workspace.websiteUrl),
      plusBadge,
    });
  }

  for (const id of ids) {
    if (!result.has(id)) {
      result.set(id, {
        workspaceId: id,
        displayName: NEUTRAL_PUBLISHER_NAME,
        image: null,
        profileHref: null,
        displayType: "organization",
        organizationType: null,
        headline: null,
        bio: null,
        publicLocation: null,
        websiteUrl: null,
        plusBadge: false,
      });
    }
  }

  return result;
}

export async function resolvePublisherIdentity(workspaceId: string) {
  const identities = await resolvePublisherIdentities([workspaceId]);
  return identities.get(workspaceId) ?? {
    workspaceId,
    displayName: NEUTRAL_PUBLISHER_NAME,
    image: null,
    profileHref: null,
    displayType: "organization" as const,
    organizationType: null,
    headline: null,
    bio: null,
    publicLocation: null,
    websiteUrl: null,
    plusBadge: false,
  };
}
