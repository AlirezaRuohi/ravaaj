import { cache } from "react";
import { PublicProfileVisibility } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { normalizePublicAvatarRef, normalizePublicHttpUrl, normalizePublicSocialLinks } from "@/lib/public-profiles/validation";
import { resolveWorkspacePlusBadges } from "@/lib/public-profiles/plus-badge";

const PUBLIC_VISIBILITIES = [PublicProfileVisibility.public, PublicProfileVisibility.unlisted] as const;

export type PublicPersonTeam = {
  id: string;
  title: string;
  bio: string | null;
  workspace: {
    id: string;
    slug: string;
    displayName: string;
    avatar: string | null;
    type: "personal" | "organization";
    verified: boolean;
    plusBadge: boolean;
  };
};

export type PublicPersonPageData = {
  userId: string;
  username: string;
  profile: {
    displayName: string;
    avatarRef: string | null;
    headline: string | null;
    bio: string | null;
    publicCity: string | null;
    websiteUrl: string | null;
    portfolioUrl: string | null;
    socialLinks: ReturnType<typeof normalizePublicSocialLinks>;
    visibility: PublicProfileVisibility;
    plusBadge: boolean;
  };
  teams: PublicPersonTeam[];
};

/**
 * Public person reads are intentionally whitelist-only. We never select private
 * User fields (phone, email, account bio/city/avatar, risk or login metadata),
 * so adding a field to User later cannot accidentally expose it here.
 */
export const getPublicPersonProfileByUsername = cache(async (rawUsername: string): Promise<PublicPersonPageData | null> => {
  const username = rawUsername.trim();
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) return null;

  const row = await prisma.user.findFirst({
    where: {
      username,
      status: "active",
      mergedIntoUserId: null,
      publicProfile: { is: { visibility: { in: [...PUBLIC_VISIBILITIES] } } },
    },
    select: {
      id: true,
      username: true,
      publicProfile: {
        select: {
          displayName: true,
          avatarRef: true,
          headline: true,
          bio: true,
          publicCity: true,
          websiteUrl: true,
          portfolioUrl: true,
          socialLinks: true,
          visibility: true,
        },
      },
      publicTeamMemberships: {
        where: {
          status: "active",
          consentVisible: true,
          managerVisible: true,
          consentAt: { not: null },
          workspace: {
            status: "active",
            OR: [
              { type: "organization" },
              { creatorProfile: { isNot: null } },
              { products: { some: { status: { in: ["approved", "published"] } } } },
              { campaigns: { some: { status: { in: ["approved", "published"] } } } },
            ],
          },
        },
        orderBy: [{ publicOrder: "asc" }, { createdAt: "asc" }],
        take: 24,
        select: {
          id: true,
          publicTitle: true,
          publicBio: true,
          workspace: {
            select: {
              id: true,
              slug: true,
              displayName: true,
              avatar: true,
              type: true,
              creatorProfile: { select: { verification: true } },
              organization: { select: { verificationStatus: true } },
            },
          },
        },
      },
    },
  });

  if (!row?.username || !row.publicProfile) return null;
  const profile = row.publicProfile;
  const personalWorkspace = await prisma.workspace.findFirst({
    where: { type: "personal", status: "active", createdByUserId: row.id },
    select: { id: true },
  });
  const plusBadges = await resolveWorkspacePlusBadges([
    ...(personalWorkspace ? [personalWorkspace.id] : []),
    ...row.publicTeamMemberships.map((membership) => membership.workspace.id),
  ]);

  return {
    userId: row.id,
    username: row.username,
    profile: {
      // No fallback to User.name: displayName must have been explicitly saved
      // into the public-profile table. Username is the only safe fallback.
      displayName: profile.displayName?.trim() || `@${row.username}`,
      avatarRef: normalizePublicAvatarRef(profile.avatarRef),
      headline: profile.headline?.trim() || null,
      bio: profile.bio?.trim() || null,
      publicCity: profile.publicCity?.trim() || null,
      websiteUrl: normalizePublicHttpUrl(profile.websiteUrl),
      portfolioUrl: normalizePublicHttpUrl(profile.portfolioUrl),
      socialLinks: normalizePublicSocialLinks(profile.socialLinks),
      visibility: profile.visibility,
      plusBadge: personalWorkspace ? plusBadges.get(personalWorkspace.id) === true : false,
    },
    teams: row.publicTeamMemberships.map((membership) => ({
      id: membership.id,
      title: membership.publicTitle,
      bio: membership.publicBio,
      workspace: {
        id: membership.workspace.id,
        slug: membership.workspace.slug,
        displayName: membership.workspace.displayName,
        avatar: membership.workspace.avatar,
        type: membership.workspace.type,
        verified:
          membership.workspace.creatorProfile?.verification === "verified"
          || membership.workspace.organization?.verificationStatus === "verified",
        plusBadge: plusBadges.get(membership.workspace.id) === true,
      },
    })),
  };
});
