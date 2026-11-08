import { cache } from "react";
import {
  Prisma,
  PublicProfileVisibility,
  ReviewStatus,
  WorkspaceMemberRole,
  WorkspaceTeamMemberStatus,
} from "@prisma/client";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { resolvePublicTeamDestination } from "@/lib/public-profiles/navigation";
import { isPublicCreatorProfileReadable } from "@/lib/public-profiles/publication-policy";
import {
  normalizePublicAvatarRef,
  normalizePublicHttpUrl,
  normalizePublicSocialLinks,
  normalizePublicSpecialties,
} from "@/lib/public-profiles/validation";
import { decodeSlug } from "@/lib/slugify";
import {
  resolvePersonalUserPlusBadges,
  resolveWorkspacePlusBadges,
} from "@/lib/public-profiles/plus-badge";
import type {
  PublicMakerProfileData,
  PublicMakerRecentActivity,
} from "@/lib/public-profiles/types";

const PUBLIC_REVIEW_STATUSES = [ReviewStatus.approved, ReviewStatus.published] as const;
const VISIBLE_PROFILE_STATES = [PublicProfileVisibility.public, PublicProfileVisibility.unlisted] as const;
const DEFAULT_COLLECTION_LIMIT = 24;
const MAX_COLLECTION_LIMIT = 60;
const DEFAULT_ACTIVITY_LIMIT = 12;
const MAX_ACTIVITY_LIMIT = 30;

const hasPublicNeed = async (workspaceId: string) => {
  const row = await prisma.$queryRaw<{ count: bigint }[]>(
    Prisma.sql`SELECT COUNT(*)::bigint AS count FROM "needs" WHERE "ownerWorkspaceId" = ${workspaceId} AND "status" IN ('approved','published') AND "contentKind" = 'need' AND ("metadata"->>'allowPublic') IS DISTINCT FROM 'false'`,
  );
  return Number(row[0]?.count ?? 0) > 0;
};

async function loadPublicNeeds(workspaceId: string, limit: number) {
  return prisma.$queryRaw<Array<{
    id: string; slug: string; title: string; description: string; category: string | null;
    wantsCount: number; followerCount: number; publishedAt: Date | null; publicCount: bigint;
  }>>(Prisma.sql`
    SELECT "id","slug","title","description","category","wantsCount","followerCount","publishedAt",
      COUNT(*) OVER() AS "publicCount"
    FROM "needs"
    WHERE "ownerWorkspaceId" = ${workspaceId}
      AND "status" IN ('approved','published')
      AND "contentKind" = 'need'
      AND ("metadata"->>'allowPublic') IS DISTINCT FROM 'false'
    ORDER BY "publishedAt" DESC, "id" ASC
    LIMIT ${limit}
  `);
}

function boundedInteger(value: unknown, fallback: number, maximum: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, maximum);
}

function jsonRecord(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function needMetadataIsPublic(value: Prisma.JsonValue | null | undefined) {
  return jsonRecord(value).allowPublic !== false && jsonRecord(value).allowPublic !== "false";
}

async function resolveMakerCanonicalSlug(rawSlug: string) {
  const slug = decodeSlug(rawSlug);
  if (!slug) return "";

  // Direct canonical reads stay compatible with the pre-alias schema during a
  // rolling deployment. The additive alias table is touched only on a miss.
  const direct = await prisma.workspace.findUnique({
    where: { slug },
    select: { slug: true },
  });
  if (direct) return direct.slug;

  try {
    const alias = await prisma.workspaceSlugAlias.findUnique({
      where: { slug },
      select: { workspace: { select: { slug: true } } },
    });
    return alias?.workspace.slug ?? slug;
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return slug;
    throw error;
  }
}

function makerEligibilityWhere(slug: string): Prisma.WorkspaceWhereInput {
  return {
    slug,
    status: "active",
    // A live product must not automatically publish a private maker profile.
    AND: [{ OR: [
      { type: "personal" },
      { type: "organization", publicProfile: { is: { visibility: { in: [...VISIBLE_PROFILE_STATES] } } } },
    ] }],
    OR: [
      { type: "organization" },
      { creatorProfile: { isNot: null } },
      { publicProfile: { is: { visibility: { in: [...VISIBLE_PROFILE_STATES] } } } },
      { products: { some: { status: { in: [...PUBLIC_REVIEW_STATUSES] } } } },
      { needs: { some: { status: { in: [...PUBLIC_REVIEW_STATUSES] }, contentKind: "need" } } },
      { campaigns: { some: { status: { in: [...PUBLIC_REVIEW_STATUSES] }, lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] } } } },
    ],
  };
}

/**
 * Lightweight identity lookup for maker mutations such as follow/unfollow.
 * It deliberately shares the exact same public eligibility rule as the main
 * maker profile query so backend routes cannot disagree about whether a maker exists.
 */
export async function getPublicMakerIdentity(rawSlug: string) {
  const canonicalSlug = await resolveMakerCanonicalSlug(rawSlug);
  if (!canonicalSlug) return null;
  return prisma.workspace.findFirst({
    where: makerEligibilityWhere(canonicalSlug),
    select: { id: true, slug: true, type: true, createdBy: { select: { name: true, publicProfile: { select: { visibility: true, followAccountIdentity: true, displayName: true, bio: true, avatarRef: true, headline: true, websiteUrl: true, publicCity: true, portfolioUrl: true } } } } },
  }).then((workspace) => {
    if (workspace?.type !== "personal") return workspace ? { id: workspace.id, slug: workspace.slug } : null;
    const profile = workspace.createdBy?.publicProfile;
    return profile && isPublicCreatorProfileReadable({ ...profile, accountName: workspace.createdBy?.name })
      ? { id: workspace.id, slug: workspace.slug }
      : null;
  });
}


export async function getPublicMakerMetadata(rawSlug: string) {
  const canonicalSlug = await resolveMakerCanonicalSlug(rawSlug);
  if (!canonicalSlug) return null;
  const workspace = await prisma.workspace.findFirst({
    where: makerEligibilityWhere(canonicalSlug),
    select: {
      id: true,
      type: true,
      displayName: true,
      bio: true,
      createdBy: { select: { name: true, publicProfile: { select: { visibility: true, followAccountIdentity: true, displayName: true, bio: true, avatarRef: true, headline: true, websiteUrl: true, publicCity: true, portfolioUrl: true } } } },
      publicProfile: { select: { headline: true, visibility: true } },
      products: { select: { id: true }, where: { status: { in: [...PUBLIC_REVIEW_STATUSES] } } },
      campaigns: { select: { id: true }, where: { status: { in: [...PUBLIC_REVIEW_STATUSES] } } },
    },
  });
  if (!workspace) return null;
  if (workspace.type === "personal") {
    const profile = workspace.createdBy?.publicProfile;
    if (!profile || !isPublicCreatorProfileReadable({ ...profile, accountName: workspace.createdBy?.name })) return null;
  }
  const baseEligible = Boolean(workspace.products.length || workspace.campaigns.length || workspace.publicProfile);
  if (!baseEligible && !(await hasPublicNeed(workspace.id))) return null;
  const extendedProfileIsVisible = Boolean(
    workspace.publicProfile &&
      (VISIBLE_PROFILE_STATES as readonly PublicProfileVisibility[]).includes(workspace.publicProfile.visibility),
  );
  return {
    displayName: workspace.displayName,
    description: extendedProfileIsVisible
      ? workspace.publicProfile?.headline || workspace.bio
      : workspace.bio,
  };
}

export async function getPublicMakerProfile(
  rawSlug: string,
  options: {
    viewerUserId?: string | null;
    collectionLimit?: number;
    activityLimit?: number;
  } = {},
): Promise<PublicMakerProfileData | null> {
  const collectionLimit = boundedInteger(options.collectionLimit, DEFAULT_COLLECTION_LIMIT, MAX_COLLECTION_LIMIT);
  const activityLimit = boundedInteger(options.activityLimit, DEFAULT_ACTIVITY_LIMIT, MAX_ACTIVITY_LIMIT);
  const contentQueryLimit = Math.max(collectionLimit, activityLimit);
  const now = new Date();
  const canonicalSlug = await resolveMakerCanonicalSlug(rawSlug);
  if (!canonicalSlug) return null;

  // This is a whitelist-only public read. Private workspace/user fields such
  // as email, phone, roles, risk, identity, banking and settlement data are
  // intentionally absent so schema growth cannot silently expand this DTO.
  const workspace = await prisma.workspace.findFirst({
    where: makerEligibilityWhere(canonicalSlug),
    select: {
      id: true,
      slug: true,
      type: true,
      displayName: true,
      avatar: true,
      bio: true,
      websiteUrl: true,
      createdBy: {
        select: {
          avatar: true,
          name: true,
          publicProfile: {
            select: {
              displayName: true,
              avatarRef: true,
              followAccountIdentity: true,
              websiteUrl: true,
              socialLinks: true,
              headline: true,
              bio: true,
              publicCity: true,
              visibility: true,
            },
          },
        },
      },
      organization: {
        select: {
          organizationType: true,
          industry: true,
          verificationStatus: true,
        },
      },
      creatorProfile: { select: { verification: true } },
      publicProfile: {
        select: {
          headline: true,
          coverImageUrl: true,
          publicLocation: true,
          specialties: true,
          socialLinks: true,
          visibility: true,
        },
      },
      _count: {
        select: {
          products: { where: { status: { in: [...PUBLIC_REVIEW_STATUSES] } } },
          campaigns: {
            where: {
              status: { in: [...PUBLIC_REVIEW_STATUSES] },
              lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
            },
          },
          teamMembers: {
            where: {
              status: WorkspaceTeamMemberStatus.active,
              consentAt: { not: null },
              consentVisible: true,
              managerVisible: true,
            },
          },
          followers: true,
        },
      },
      products: {
        where: { status: { in: [...PUBLIC_REVIEW_STATUSES] } },
        select: {
          id: true,
          slug: true,
          title: true,
          tagline: true,
          description: true,
          coverImage: true,
          category: true,
          publishedAt: true,
          createdAt: true,
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
        take: contentQueryLimit,
      },
      campaigns: {
        where: {
          status: { in: [...PUBLIC_REVIEW_STATUSES] },
          lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
        },
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          currentAmount: true,
          targetAmount: true,
          supporterCount: true,
          lifecycleStatus: true,
          publishedAt: true,
          createdAt: true,
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
        take: contentQueryLimit,
      },
      needs: {
        where: { status: { in: [...PUBLIC_REVIEW_STATUSES] }, contentKind: "need" },
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          category: true,
          wantsCount: true,
          followerCount: true,
          metadata: true,
          publishedAt: true,
          createdAt: true,
        },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
        take: contentQueryLimit,
      },
      teamMembers: {
        where: {
          status: WorkspaceTeamMemberStatus.active,
          consentAt: { not: null },
          consentVisible: true,
          managerVisible: true,
        },
        select: {
          id: true,
          memberType: true,
          displayName: true,
          avatarUrl: true,
          publicTitle: true,
          publicBio: true,
          portfolioUrl: true,
          websiteUrl: true,
          publicOrder: true,
          user: {
            select: {
              id: true,
              username: true,
              publicProfile: { select: { visibility: true } },
            },
          },
        },
        orderBy: [{ publicOrder: "asc" }, { createdAt: "asc" }],
        take: 100,
      },
    },
  });

  if (!workspace) return null;
  if (workspace.type === "personal") {
    const profile = workspace.createdBy?.publicProfile;
    if (!profile || !isPublicCreatorProfileReadable({ ...profile, accountName: workspace.createdBy?.name })) return null;
  }
  const baseEligible = Boolean(workspace.products.length || workspace.campaigns.length || workspace.publicProfile);
  if (!baseEligible && !(await hasPublicNeed(workspace.id))) return null;

  const visibleNeeds = workspace.needs.filter((need) => needMetadataIsPublic(need.metadata)).slice(0, collectionLimit);
  const extendedProfileIsVisible = Boolean(
    workspace.publicProfile && (VISIBLE_PROFILE_STATES as readonly PublicProfileVisibility[]).includes(workspace.publicProfile.visibility),
  );
  const extendedProfileVisible = extendedProfileIsVisible;

  const registeredTeamUserIds = workspace.teamMembers
    .filter((member) => member.memberType === "registered" && member.user?.id)
    .map((member) => member.user!.id);

  const [viewerMembership, viewerFollow, publicNeedRows, campaignUpdates, plusBadges, personalPlusBadges] = await Promise.all([
    options.viewerUserId
      ? prisma.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId: workspace.id, userId: options.viewerUserId } },
          select: { role: true, status: true },
        })
      : null,
    options.viewerUserId
      ? prisma.workspaceFollower.findUnique({
          where: { workspaceId_userId: { workspaceId: workspace.id, userId: options.viewerUserId } },
          select: { id: true },
        })
      : null,
    loadPublicNeeds(workspace.id, contentQueryLimit),
    prisma.campaignUpdate.findMany({
      where: {
        publishedAt: { lte: now },
        campaign: {
          ownerWorkspaceId: workspace.id,
          status: { in: [...PUBLIC_REVIEW_STATUSES] },
          lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
        },
      },
      select: {
        id: true,
        title: true,
        publishedAt: true,
        campaign: { select: { id: true, slug: true, title: true } },
      },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: activityLimit,
    }),
    resolveWorkspacePlusBadges([workspace.id], now),
    resolvePersonalUserPlusBadges(registeredTeamUserIds, now),
  ]);

  const publicNeedCount = Number(publicNeedRows[0]?.publicCount ?? 0);
  if (!baseEligible && publicNeedCount === 0) return null;
  const viewerIsMember = viewerMembership?.status === "active";
  const viewerCanManage = Boolean(
    viewerIsMember &&
      (viewerMembership?.role === WorkspaceMemberRole.owner || viewerMembership?.role === WorkspaceMemberRole.admin),
  );

  const products = workspace.products.map((product) => ({
    id: product.id,
    slug: product.slug,
    title: product.title,
    tagline: product.tagline,
    description: product.description,
    coverImage: product.coverImage,
    category: product.category,
    publishedAt: product.publishedAt?.toISOString() ?? null,
  }));

  const campaigns = workspace.campaigns.map((campaign) => ({
    id: campaign.id,
    slug: campaign.slug,
    title: campaign.title,
    summary: campaign.summary,
    currentAmount: campaign.currentAmount,
    targetAmount: campaign.targetAmount,
    supporterCount: campaign.supporterCount,
    lifecycleStatus: campaign.lifecycleStatus,
    publishedAt: campaign.publishedAt?.toISOString() ?? null,
  }));

  const needs = visibleNeeds.map((need) => ({
    id: need.id,
    slug: need.slug,
    title: need.title,
    description: need.description,
    category: need.category,
    wantsCount: need.wantsCount,
    followerCount: need.followerCount,
    publishedAt: need.publishedAt?.toISOString() ?? null,
  }));

  const team: PublicMakerProfileData["team"] = workspace.teamMembers.map((member) => {
    const destination = resolvePublicTeamDestination({
      memberType: member.memberType,
      registeredUsername: member.user?.username ?? null,
      registeredProfilePublic: member.user?.publicProfile?.visibility === PublicProfileVisibility.public,
      // memberType: true keeps the registered collaborator contract explicit.
      portfolioUrl: member.portfolioUrl,
      websiteUrl: member.websiteUrl,
    });
    return {
      id: member.id,
      memberType: member.memberType,
      displayName: member.displayName,
      avatarUrl: member.avatarUrl,
      publicTitle: member.publicTitle,
      publicBio: member.publicBio,
      plusBadge: member.memberType === "registered" && member.user?.id
        ? personalPlusBadges.get(member.user.id) === true
        : false,
      destination: destination ?? null,
    };
  });

  const recentActivity: PublicMakerRecentActivity[] = [
    ...workspace.products.flatMap((product) => product.publishedAt
      ? [{
          id: `product:${product.id}`,
          type: "product_published" as const,
          entityType: "product" as const,
          entityId: product.id,
          slug: product.slug,
          title: product.title,
          occurredAt: product.publishedAt.toISOString(),
        }]
      : []),
    ...visibleNeeds.flatMap((need) => need.publishedAt
      ? [{
          id: `need:${need.id}`,
          type: "need_published" as const,
          entityType: "need" as const,
          entityId: need.id,
          slug: need.slug,
          title: need.title,
          occurredAt: need.publishedAt.toISOString(),
        }]
      : []),
    ...workspace.campaigns.flatMap((campaign) => campaign.publishedAt
      ? [{
          id: `campaign:${campaign.id}`,
          type: "campaign_started" as const,
          entityType: "campaign" as const,
          entityId: campaign.id,
          slug: campaign.slug,
          title: campaign.title,
          occurredAt: campaign.publishedAt.toISOString(),
        }]
      : []),
    ...campaignUpdates.map((update) => ({
      id: `campaign-update:${update.id}`,
      type: "campaign_update_published" as const,
      entityType: "campaign" as const,
      entityId: update.campaign.id,
      slug: update.campaign.slug,
      title: update.title,
      parentTitle: update.campaign.title,
      occurredAt: update.publishedAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, activityLimit);

  const profile = workspace.publicProfile;
  const specialties = extendedProfileVisible ? normalizePublicSpecialties(profile?.specialties) : [];
  const isPersonalWorkspace = workspace.type === "personal";
  const rawOwnerProfile = isPersonalWorkspace ? workspace.createdBy?.publicProfile ?? null : null;
  const ownerPublicProfile = rawOwnerProfile && (VISIBLE_PROFILE_STATES as readonly PublicProfileVisibility[]).includes(rawOwnerProfile.visibility)
    ? rawOwnerProfile : null;
  // Personal profile fields are exposed only after the owner explicitly makes
  // the public identity visible. A private draft must never leak on /creators.
  const socialLinks = isPersonalWorkspace
    ? ownerPublicProfile ? normalizePublicSocialLinks(ownerPublicProfile.socialLinks) : []
    : extendedProfileVisible ? normalizePublicSocialLinks(profile?.socialLinks) : [];
  const avatarUrl = ownerPublicProfile
    ? normalizePublicAvatarRef(ownerPublicProfile.avatarRef)
      ?? (ownerPublicProfile.followAccountIdentity ? normalizePublicAvatarRef(workspace.createdBy?.avatar) : null)
    : workspace.avatar;
  const websiteUrl = isPersonalWorkspace
    ? ownerPublicProfile ? normalizePublicHttpUrl(ownerPublicProfile.websiteUrl) : null
    : normalizePublicHttpUrl(workspace.websiteUrl);
  const bio = ownerPublicProfile?.bio ?? workspace.bio;
  const headline = isPersonalWorkspace
    ? ownerPublicProfile?.headline ?? null
    : extendedProfileVisible ? profile?.headline ?? null : null;
  const publicLocation = isPersonalWorkspace
    ? ownerPublicProfile?.publicCity ?? null
    : extendedProfileVisible ? profile?.publicLocation ?? null : null;

  return {
    maker: {
      id: workspace.id,
      slug: workspace.slug,
      displayName: isPersonalWorkspace && ownerPublicProfile ? (ownerPublicProfile.followAccountIdentity ? workspace.createdBy?.name : ownerPublicProfile.displayName) || workspace.displayName : workspace.displayName,
      avatarUrl,
      bio,
      websiteUrl,
      headline,
      coverImageUrl: extendedProfileVisible ? profile?.coverImageUrl ?? null : null,
      publicLocation,
      profileVisibility: profile?.visibility ?? PublicProfileVisibility.private,
      type: workspace.type,
      organizationType: workspace.organization?.organizationType ?? null,
      industry: workspace.organization?.industry ?? null,
      verified:
        workspace.creatorProfile?.verification === "verified" ||
        workspace.organization?.verificationStatus === "verified",
      plusBadge: plusBadges.get(workspace.id) === true,
    },
    stats: {
      products: workspace._count.products,
      campaigns: workspace._count.campaigns,
      needs: publicNeedCount,
      team: workspace._count.teamMembers,
      followers: workspace._count.followers,
    },
    products,
    campaigns,
    needs,
    team,
    followers: workspace._count.followers,
    recentActivity,
    specialties,
    socialLinks,
    viewerState: {
      loggedIn: Boolean(options.viewerUserId),
      following: Boolean(viewerFollow),
      canFollow: Boolean(options.viewerUserId) && !viewerIsMember,
      canManage: viewerCanManage,
    },
  };
}


export const getMakerPageData = cache((slug: string) => getPublicMakerProfile(slug));
