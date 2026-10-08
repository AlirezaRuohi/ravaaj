import type {
  PublicProfileVisibility,
  WorkspaceTeamMemberStatus,
  WorkspaceTeamMemberType,
  WorkspaceType,
} from "@prisma/client";
import type { PublicPortfolioLink, PublicSocialLink } from "@/lib/public-profiles/validation";

export type PublicPersonProfile = {
  username: string;
  displayName: string;
  avatarRef: string | null;
  headline: string | null;
  bio: string | null;
  publicCity: string | null;
  websiteUrl: string | null;
  portfolioUrl: string | null;
  portfolioLinks: PublicPortfolioLink[];
  socialLinks: PublicSocialLink[];
  visibility: PublicProfileVisibility;
};

export type PublicMakerProfile = {
  workspaceId: string;
  slug: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  websiteUrl: string | null;
  headline: string | null;
  coverImageUrl: string | null;
  publicLocation: string | null;
  specialties: string[];
  socialLinks: PublicSocialLink[];
  visibility: PublicProfileVisibility;
};

export type PublicTeamMember = {
  id: string;
  memberType: WorkspaceTeamMemberType;
  status: WorkspaceTeamMemberStatus;
  displayName: string;
  avatarUrl: string | null;
  publicTitle: string;
  publicBio: string | null;
  registeredUsername: string | null;
  portfolioUrl: string | null;
  websiteUrl: string | null;
};

export type PublicTeamDestination =
  | { kind: "internal"; href: string }
  | { kind: "portfolio"; href: string }
  | { kind: "website"; href: string }
  | null;

export type PublicMakerRecentActivity = {
  id: string;
  type: "product_published" | "need_published" | "campaign_started" | "campaign_update_published";
  entityType: "product" | "need" | "campaign";
  entityId: string;
  slug: string;
  title: string;
  parentTitle?: string;
  occurredAt: string;
};

export type PublicMakerProfileData = {
  maker: {
    id: string;
    slug: string;
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    websiteUrl: string | null;
    headline: string | null;
    coverImageUrl: string | null;
    publicLocation: string | null;
    profileVisibility: PublicProfileVisibility;
    type: WorkspaceType;
    organizationType: string | null;
    industry: string | null;
    verified: boolean;
    plusBadge: boolean;
  };
  stats: {
    products: number;
    campaigns: number;
    needs: number;
    team: number;
    followers: number;
  };
  products: Array<{
    id: string;
    slug: string;
    title: string;
    tagline: string | null;
    description: string | null;
    coverImage: string | null;
    category: string | null;
    publishedAt: string | null;
  }>;
  campaigns: Array<{
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    currentAmount: number;
    targetAmount: number | null;
    supporterCount: number;
    lifecycleStatus: string;
    publishedAt: string | null;
  }>;
  needs: Array<{
    id: string;
    slug: string;
    title: string;
    description: string;
    category: string | null;
    wantsCount: number;
    followerCount: number;
    publishedAt: string | null;
  }>;
  team: Array<{
    id: string;
    memberType: WorkspaceTeamMemberType;
    displayName: string;
    avatarUrl: string | null;
    publicTitle: string;
    publicBio: string | null;
    plusBadge: boolean;
    destination: PublicTeamDestination;
  }>;
  followers: number;
  recentActivity: PublicMakerRecentActivity[];
  specialties: string[];
  socialLinks: PublicSocialLink[];
  viewerState: {
    loggedIn: boolean;
    following: boolean;
    canFollow: boolean;
    canManage: boolean;
  };
};
