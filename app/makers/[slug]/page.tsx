import type { Metadata } from "next";
import { cache, type ReactNode } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { PublicProfileVisibility } from "@prisma/client";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import {
  buildMakerJsonLd,
  getMakerCanonicalPath,
  getMakerSeoDescription,
  getPublicSiteUrl,
  toAbsolutePublicUrl,
} from "@/lib/public-profiles/maker-seo";
import { getPublicMakerProfile } from "@/lib/public-profiles/makers";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import MakerProfileClient from "./MakerProfileClient";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const SITE_URL = getPublicSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

// Prisma calls are not automatically memoized by Next.js. React cache keeps
// metadata generation and the page render on one shared public-profile read.
const getMakerPageData = cache((slug: string) => getPublicMakerProfile(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getMakerPageData((await params).slug);
  if (!profile) return { title: "سازنده پیدا نشد | رواج", robots: { index: false, follow: false } };
  const maker = profile.maker;
  const title = `${maker.displayName} | رواج`;
  const description = getMakerSeoDescription(profile);
  const canonical = getMakerCanonicalPath(maker.slug);
  const indexable = maker.profileVisibility === PublicProfileVisibility.public;
  const socialImage = toAbsolutePublicUrl(maker.coverImageUrl || maker.avatarUrl, SITE_URL);

  return {
    title,
    description,
    alternates: { canonical },
    robots: {
      index: indexable,
      follow: indexable,
      googleBot: indexable
        ? { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 }
        : { index: false, follow: false },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: maker.type === "personal" ? "profile" : "website",
      siteName: "رواج",
      locale: "fa_IR",
      images: socialImage ? [{ url: socialImage, alt: maker.displayName }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: socialImage ? [socialImage] : undefined,
    },
  };
}

export default async function MakerPage({ params }: Props) {
  const requestedSlug = (await params).slug;
  const profile = await getMakerPageData(requestedSlug);
  if (!profile) notFound();
  if (decodeURIComponent(requestedSlug) !== profile.maker.slug) {
    permanentRedirect(`/makers/${encodeURIComponent(profile.maker.slug)}`);
  }
  const linkedTeamMemberCount = profile.team.filter((member) => member.destination).length;
  const profileContent: ReactNode = <MakerProfileClient profile={profile} linkedTeamMemberCount={linkedTeamMemberCount} />;
  const structuredData = buildMakerJsonLd(profile, SITE_URL);
  if (profile.maker.slug) permanentRedirect(`/creators/${encodeURIComponent(profile.maker.slug)}`);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <AnalyticsTracker eventType="CREATOR_VIEW" entityType="workspace" entityId={profile.maker.id} entitySlug={profile.maker.slug} />
      {profileContent}
    </>
  );
}
