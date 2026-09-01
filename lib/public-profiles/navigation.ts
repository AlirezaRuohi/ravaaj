type PublicTeamDestinationInput = {
  memberType?: "registered" | "external" | null;
  registeredUsername?: string | null;
  registeredProfilePublic?: boolean;
  portfolioUrl?: string | null;
  websiteUrl?: string | null;
};

export function resolvePublicTeamDestination(
  input: PublicTeamDestinationInput,
) {
  if (input.memberType === "registered") {
    return input.registeredProfilePublic && input.registeredUsername
      ? `/people/${input.registeredUsername}`
      : null;
  }

  if (input.memberType === "external") {
    return input.portfolioUrl ?? input.websiteUrl ?? null;
  }

  return null;
}
