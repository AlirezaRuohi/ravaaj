import type { PublicMakerProfileData } from "@/lib/public-profiles/types";
import { normalizePublicHttpUrl } from "@/lib/public-profiles/validation";
import { getPublicSiteUrl as getCanonicalPublicSiteUrl } from "@/lib/site-url";

const DEFAULT_SITE_URL = getCanonicalPublicSiteUrl();

export function getPublicSiteUrl(value: string | null | undefined) {
  try {
    const parsed = new URL(value?.trim() || DEFAULT_SITE_URL);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return DEFAULT_SITE_URL;
    if (parsed.username || parsed.password) return DEFAULT_SITE_URL;
    if (["www.ravaaj.ir", "rawag.ir", "www.rawag.ir"].includes(parsed.hostname.toLowerCase())) return DEFAULT_SITE_URL;
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function getMakerCanonicalPath(slug: string) {
  return `/creators/${encodeURIComponent(slug)}`;
}

export function toAbsolutePublicUrl(value: string | null | undefined, siteUrl: string) {
  if (!value?.trim()) return null;
  const candidate = value.trim();
  if (candidate.startsWith("/")) {
    try {
      return new URL(candidate, `${siteUrl}/`).toString();
    } catch {
      return null;
    }
  }
  return normalizePublicHttpUrl(candidate);
}

export function getMakerSeoDescription(profile: PublicMakerProfileData) {
  const fallback = `محصولات، نیازها و همراهی‌های ${profile.maker.displayName} در رواج`;
  return (profile.maker.headline || profile.maker.bio || fallback)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 155);
}

export function buildMakerJsonLd(profile: PublicMakerProfileData, rawSiteUrl?: string | null) {
  const siteUrl = getPublicSiteUrl(rawSiteUrl);
  const makerPath = getMakerCanonicalPath(profile.maker.slug);
  const makerUrl = new URL(makerPath, `${siteUrl}/`).toString();
  const entityId = `${makerUrl}#maker`;
  const description = getMakerSeoDescription(profile);
  const image = toAbsolutePublicUrl(profile.maker.coverImageUrl || profile.maker.avatarUrl, siteUrl);
  const sameAs = Array.from(new Set([
    profile.maker.websiteUrl,
    ...profile.socialLinks.map((social) => social.url),
  ].map((url) => toAbsolutePublicUrl(url, siteUrl)).filter((url): url is string => Boolean(url))));

  const team = profile.team.map((member) => {
    const url = toAbsolutePublicUrl(member.destination?.href, siteUrl);
    const person: Record<string, unknown> = {
      "@type": "Person",
      name: member.displayName,
      jobTitle: member.publicTitle,
      description: member.publicBio || undefined,
      url: url || undefined,
    };
    if (profile.maker.type === "organization") person.worksFor = { "@id": entityId };
    return person;
  });

  const entity: Record<string, unknown> = {
    "@type": profile.maker.type === "organization" ? "Organization" : "Person",
    "@id": entityId,
    name: profile.maker.displayName,
    alternateName: profile.maker.slug,
    url: makerUrl,
    description,
    image: image ? { "@type": "ImageObject", url: image } : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    knowsAbout: profile.specialties.length ? profile.specialties : undefined,
    member: profile.maker.type === "organization" && team.length ? team : undefined,
    colleague: profile.maker.type === "personal" && team.length ? team : undefined,
  };
  if (profile.maker.publicLocation) {
    entity[profile.maker.type === "organization" ? "location" : "homeLocation"] = {
      "@type": "Place",
      name: profile.maker.publicLocation,
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${makerUrl}#profile`,
        url: makerUrl,
        name: `${profile.maker.displayName} | رواج`,
        description,
        inLanguage: "fa-IR",
        mainEntity: { "@id": entityId },
      },
      entity,
      {
        "@type": "BreadcrumbList",
        "@id": `${makerUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "سازندگان", item: `${siteUrl}/search` },
          { "@type": "ListItem", position: 3, name: profile.maker.displayName, item: makerUrl },
        ],
      },
    ],
  };
}
