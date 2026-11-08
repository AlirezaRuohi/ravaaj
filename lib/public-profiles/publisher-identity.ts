import { WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";
import { resolveWorkspacePlusBadges } from "@/lib/public-profiles/plus-badge";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import { isPublicCreatorProfileReadable } from "@/lib/public-profiles/publication-policy";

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

const NEUTRAL_PUBLISHER_NAME = "سازنده رواج";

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
      const followsAccountIdentity = profile?.followAccountIdentity === true;
      const profileIsPublished = Boolean(username && profile && isPublicCreatorProfileReadable({
        visibility: profile.visibility,
        followAccountIdentity: followsAccountIdentity,
        displayName: profile.displayName,
        accountName: owner?.name,
        bio: profile.bio,
        avatarRef: profile.avatarRef,
        headline: profile.headline,
        websiteUrl: profile.websiteUrl,
        publicCity: profile.publicCity,
      }));
      result.set(workspace.id, {
        workspaceId: workspace.id,
        displayName: profileIsPublished
          ? followsAccountIdentity ? clean(owner?.name)! : clean(profile?.displayName)!
          : NEUTRAL_PUBLISHER_NAME,
        image: profileIsPublished
          ? normalizePublicAvatarRef(profile?.avatarRef)
            ?? (followsAccountIdentity ? normalizePublicAvatarRef(owner?.avatar) : null)
          : null,
        profileHref: profileIsPublished ? `/people/${encodeURIComponent(username!)}` : null,
        displayType: "person",
        organizationType: null,
        headline: profileIsPublished ? clean(profile?.headline) : null,
        bio: profileIsPublished ? clean(profile?.bio) : null,
        publicLocation: profileIsPublished ? clean(profile?.publicCity) : null,
        websiteUrl: profileIsPublished ? clean(profile?.websiteUrl) : null,
        plusBadge: profileIsPublished && plusBadge,
      });
      continue;
    }

    // An organization workspace can own published products without ever
    // publishing a creator profile. That is NOT consent to expose its identity.
    const organizationIsPublished = workspace.publicProfile?.visibility === "public"
      || workspace.publicProfile?.visibility === "unlisted";
    result.set(workspace.id, {
      workspaceId: workspace.id,
      displayName: organizationIsPublished
        ? clean(workspace.displayName) ?? NEUTRAL_PUBLISHER_NAME : NEUTRAL_PUBLISHER_NAME,
      image: organizationIsPublished ? normalizePublicAvatarRef(workspace.avatar) : null,
      profileHref: organizationIsPublished && clean(workspace.slug)
        ? `/creators/${encodeURIComponent(workspace.slug)}` : null,
      displayType: "organization",
      organizationType: workspace.organization?.organizationType ?? null,
      headline: organizationIsPublished ? clean(workspace.publicProfile?.headline) : null,
      bio: organizationIsPublished ? clean(workspace.bio) : null,
      publicLocation: organizationIsPublished ? clean(workspace.publicProfile?.publicLocation) : null,
      websiteUrl: organizationIsPublished ? clean(workspace.websiteUrl) : null,
      plusBadge: organizationIsPublished && plusBadge,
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
