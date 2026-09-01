import { normalizePublicHttpUrl } from "@/lib/public-profiles/validation";
import type { PublicTeamDestination } from "@/lib/public-profiles/types";

/**
 * A registered collaborator links internally only when that person explicitly published
 * the profile as `public`. An `unlisted` page must not be discoverable via a maker page. A private/unpublished profile never
 * overrides an external portfolio link merely because a username exists.
 */
export function resolvePublicTeamDestination(input: {
  registeredUsername?: string | null;
  registeredProfilePublic?: boolean;
  portfolioUrl?: string | null;
  websiteUrl?: string | null;
}): PublicTeamDestination {
  const username = typeof input.registeredUsername === "string" ? input.registeredUsername.trim() : "";
  if (username && input.registeredProfilePublic) {
    return { kind: "internal", href: `/people/${encodeURIComponent(username)}` };
  }

  const portfolioUrl = normalizePublicHttpUrl(input.portfolioUrl);
  if (portfolioUrl) return { kind: "portfolio", href: portfolioUrl };

  const websiteUrl = normalizePublicHttpUrl(input.websiteUrl);
  if (websiteUrl) return { kind: "website", href: websiteUrl };

  return null;
}
