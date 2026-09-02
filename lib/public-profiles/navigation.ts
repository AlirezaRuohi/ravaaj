import type { WorkspaceTeamMemberType } from "@prisma/client";
import type { PublicTeamDestination } from "./types";

type PublicTeamDestinationInput = {
  memberType: WorkspaceTeamMemberType;
  registeredUsername?: string | null;
  registeredProfilePublic?: boolean;
  portfolioUrl?: string | null;
  websiteUrl?: string | null;
};

export function resolvePublicTeamDestination(
  input: PublicTeamDestinationInput,
): PublicTeamDestination {
  const username = input.registeredUsername;

  if (input.memberType === "registered") {
    return username && input.registeredProfilePublic
      ? { kind: "internal", href: `/people/${encodeURIComponent(username)}` }
      : null;
  }

  if (input.memberType !== "external") return null;

  if (input.portfolioUrl) {
    return { kind: "portfolio", href: input.portfolioUrl };
  }

  if (input.websiteUrl) {
    return { kind: "website", href: input.websiteUrl };
  }

  return null;
}
