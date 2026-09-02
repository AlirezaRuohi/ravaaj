import type { WorkspaceTeamMemberType } from "@prisma/client";
import type { PublicTeamDestination } from "./types";
import { normalizePublicHttpUrl } from "./validation";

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

  const portfolioUrl = normalizePublicHttpUrl(input.portfolioUrl);
  if (portfolioUrl) {
    return { kind: "portfolio", href: portfolioUrl };
  }

  const websiteUrl = normalizePublicHttpUrl(input.websiteUrl);
  if (websiteUrl) {
    return { kind: "website", href: websiteUrl };
  }

  return null;
}
