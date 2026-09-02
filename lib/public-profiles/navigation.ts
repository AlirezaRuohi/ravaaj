import type { PublicTeamDestination } from "./types";

type PublicTeamDestinationInput = {
  memberType?: "registered" | "external" | null;
  registeredUsername?: string | null;
  registeredProfilePublic?: boolean;
  portfolioUrl?: string | null;
  websiteUrl?: string | null;
};

export function resolvePublicTeamDestination(
  input: PublicTeamDestinationInput,
): PublicTeamDestination {
  if (input.memberType === "registered") {
    return input.registeredProfilePublic && input.registeredUsername
      ? { kind: "internal", href: `/people/${input.registeredUsername}` }
      : null;
  }

  if (input.memberType === "external") {
    if (input.portfolioUrl) {
      return { kind: "portfolio", href: input.portfolioUrl };
    }

    if (input.websiteUrl) {
      return { kind: "website", href: input.websiteUrl };
    }
  }

  return null;
}
