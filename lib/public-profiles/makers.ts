import {
  Prisma,
  PublicProfileVisibility,
  ReviewStatus,
  WorkspaceMemberRole,
  WorkspaceTeamMemberStatus,
} from "@prisma/client";
import { PUBLIC_CAMPAIGN_LIFECYCLES } from "@/lib/campaign-access-policy";
import { prisma } from "@/lib/db/prisma";
import { resolvePublicTeamDestination } from "@/lib/public-profiles/navigation";
import {
  normalizePublicHttpUrl,
  normalizePublicSocialLinks,
  normalizePublicSpecialties,
} from "@/lib/public-profiles/validation";
import { decodeSlug } from "@/lib/slugify";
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

function boundedInteger(value: unknown, fallback: number, maximum: number) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, maximum);
}

function extendedProfileIsVisible(visibility: PublicProfileVisibility | null | undefined) {
  return Boolean(
    visibility &&
      (VISIBLE_PROFILE_STATES as readonly PublicProfileVisibility[]).includes(visibility),
  );
}

type MakerEligibilityShape = {
  type: string;
  creatorProfile: unknown | null;
  publicProfile: { visibility: PublicProfileVisibility } | null;
  productCount: number;
  campaignCount: number;
};

function hasBasePublicMakerSurface(workspace: MakerEligibilityShape) {
  return (
    workspace.type === "organization" ||
    Boolean(workspace.creatorProfile) ||
    extendedProfileIsVisible(workspace.publicProfile?.visibility) ||
    workspace.productCount > 0 ||
    workspace.campaignCount > 0
  );
}

async function hasPublicNeed(workspaceId: string) {
  const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1
      FROM "needs"
      WHERE "ownerWorkspaceId" = ${workspaceId}
        AND "contentKind" = 'need'
        AND "status" IN ('approved', 'published')
        AND ("metadata"->>'allowPublic') IS DISTINCT FROM 'false'
    ) AS "exists"
  `);
  return Boolean(rows[0]?.exists);
}

type PublicNeedQueryRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string | null;
  wantsCount: number;
  followerCount: number;
  publishedAt: Date | null;
  createdAt: Date;
  publicCount: bigint;
};

/**
 * Need visibility still lives in a legacy JSON field. Keep the JSON predicate in
 * PostgreSQL so private rows are never materialized in application memory and a
 * single bounded query can return both the visible page and the exact public count.
 */
async function loadPublicNeeds(workspaceId: string, limit: number) {
  return prisma.$queryRaw<PublicNeedQueryRow[]>(Prisma.sql`
    SELECT
      "id",
      "slug",
      "title",
      "description",
      "category",
      "wantsCount",
      "followerCount",
      "publishedAt",
      "createdAt",
      COUNT(*) OVER() AS "publicCount"
    FROM "needs"
    WHERE "ownerWorkspaceId" = ${workspaceId}
      AND "contentKind" = 'need'
      AND "status" IN ('approved', 'published')
      AND ("metadata"->>'allowPublic') IS DISTINCT FROM 'false'
    ORDER BY "publishedAt" DESC NULLS LAST, "createdAt" DESC, "id" ASC
    LIMIT ${limit}
  `);
}

async function getEligibleMakerSummary(rawSlug: string) {
  const workspace = await prisma.workspace.findFirst({
    where: { slug: decodeSlug(rawSlug), status: "active" },
    select: {
      id: true,
      slug: true,
      type: true,
      displayName: true,
      bio: true,
      creatorProfile: { select: { id: true } },
      publicProfile: { select: { headline: true, visibility: true } },
      _count: {
        select: {
          products: { where: { status: { in: [...PUBLIC_REVIEW_STATUSES] } } },
          campaigns: {
            where: {
              status: { in: [...PUBLIC_REVIEW_STATUSES] },
              lifecycleStatus: { in: [...PUBLIC_CAMPAIGN_LIFECYCLES] },
            },
          },
        },
      },
    },
  });
  if (!workspace) return null;

  const baseEligible = hasBasePublicMakerSurface({
    type: workspace.type,
    creatorProfile: workspace.creatorProfile,
    publicProfile: workspace.publicProfile,
    productCount: workspace._count.products,
    campaignCount: workspace._count.campaigns,
  });
  if (!baseEligible && !(await hasPublicNeed(workspace.id))) return null;
  return workspace;
}

/**
 * Lightweight identity lookup for maker mutations such as follow/unfollow.
 * It shares the same public eligibility rules as the full profile query,
 * including the legacy JSON privacy flag used by needs.
 */
export async function getPublicMakerIdentity(rawSlug: string) {
  const workspace = await getEligibleMakerSummary(rawSlug);
  return workspace ? { id: workspace.id, slug: workspace.slug } : null;
}

export async function getPublicMakerMetadata(rawSlug: string) {
  const workspace = await getEligibleMakerSummary(rawSlug);
  if (!workspace) return null;
  const extendedProfileVisible = extendedProfileIsVisible(workspace.publicProfile?.visibility);
  return {
    displayName: workspace.displayName,
    description: extendedProfileVisible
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

  const workspace = await prisma.workspace.findFirst({
    where: { slug: decodeSlug(rawSlug), status: "active" },
    select: {
      id: true,
      slug: true,
      type: true,
      displayName: true,
      avatar: true,
      bio: true,
      websiteUrl: true,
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

  const [viewerMembership, viewerFollow, publicNeedRows, campaignUpdates] = await Promise.all([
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
  ]);

  const publicNeedCount = Number(publicNeedRows[0]?.publicCount ?? 0);
  const baseEligible = hasBasePublicMakerSurface({
    type: workspace.type,
    creatorProfile: workspace.creatorProfile,
    publicProfile: workspace.publicProfile,
    productCount: workspace._count.products,
    campaignCount: workspace._count.campaigns,
  });
  if (!baseEligible && publicNeedCount === 0) return null;

  const extendedProfileVisible = extendedProfileIsVisible(workspace.publicProfile?.visibility);
  const viewerIsMember = viewerMembership?.status === "active";
  const viewerCanManage = Boolean(
    viewerIsMember &&
      (viewerMembership?.role === WorkspaceMemberRole.owner || viewerMembership?.role === WorkspaceMemberRole.admin),
  );

  const products = workspace.products.slice(0, collectionLimit).map((product) => ({
    id: product.id,
    slug: product.slug,
    title: product.title,
    tagline: product.tagline,
    description: product.description,
    coverImage: product.coverImage,
    category: product.category,
    publishedAt: product.publishedAt?.toISOString() ?? null,
  }));

  const campaigns = workspace.campaigns.slice(0, collectionLimit).map((campaign) => ({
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

  const visibleNeeds = publicNeedRows.slice(0, collectionLimit);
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

  const team = workspace.teamMembers.map((member) => {
    const destination = resolvePublicTeamDestination({
      memberType: member.memberType,
      registeredUsername: member.user?.username ?? null,
      registeredProfilePublic: member.user?.publicProfile?.visibility === PublicProfileVisibility.public,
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
      destination,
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
    ...publicNeedRows.flatMap((need) => need.publishedAt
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
  const socialLinks = extendedProfileVisible ? normalizePublicSocialLinks(profile?.socialLinks) : [];

  return {
    maker: {
      id: workspace.id,
      slug: workspace.slug,
      displayName: workspace.displayName,
      avatarUrl: workspace.avatar,
      bio: workspace.bio,
      websiteUrl: normalizePublicHttpUrl(workspace.websiteUrl),
      headline: extendedProfileVisible ? profile?.headline ?? null : null,
      coverImageUrl: extendedProfileVisible ? profile?.coverImageUrl ?? null : null,
      publicLocation: extendedProfileVisible ? profile?.publicLocation ?? null : null,
      profileVisibility: profile?.visibility ?? PublicProfileVisibility.private,
      type: workspace.type,
      organizationType: workspace.organization?.organizationType ?? null,
      industry: workspace.organization?.industry ?? null,
      verified:
        workspace.creatorProfile?.verification === "verified" ||
        workspace.organization?.verificationStatus === "verified",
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
