import type { PublicProfileVisibility, WorkspaceTeamMemberStatus, WorkspaceTeamMemberType } from "@prisma/client";
import type { PublicSocialLink } from "@/lib/public-profiles/validation";

export type PublicPersonProfile = {
  username: string;
  displayName: string;
  avatarRef: string | null;
  headline: string | null;
  bio: string | null;
  publicCity: string | null;
  websiteUrl: string | null;
  portfolioUrl: string | null;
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
