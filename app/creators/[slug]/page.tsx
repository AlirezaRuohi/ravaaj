import type { Metadata } from "next";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { PublicProfileVisibility } from "@prisma/client";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import CreatorPageClient, { type CreatorBadge } from "@/components/creator/CreatorPageClient";
import { getSessionUserId } from "@/lib/auth/session";
import { dbGetCreatorDiscussions } from "@/lib/data/creator-discussions";
import { dbListProducts, dbListWorkspaceProductBadges } from "@/lib/data/products";
import {
  getMakerSeoDescription,
  getPublicSiteUrl,
  toAbsolutePublicUrl,
} from "@/lib/public-profiles/maker-seo";
import { getPublicMakerProfile } from "@/lib/public-profiles/makers";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Props = { params: Promise<{ slug: string }> };

const SITE_URL = getPublicSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

// Next.js does not memoize Prisma calls, so metadata and the page share one
// public-profile read per request.
const getCreatorPageData = cache((slug: string) => getPublicMakerProfile(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getCreatorPageData((await params).slug);
  if (!profile) return { title: "سازنده پیدا نشد | رواج", robots: { index: false, follow: false } };
  const maker = profile.maker;
  const title = `${maker.displayName} | رواج`;
  const description = getMakerSeoDescription(profile);
  const canonical = `/creators/${encodeURIComponent(maker.slug)}`;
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

export default async function CreatorPage({ params }: Props) {
  const requestedSlug = (await params).slug;
  const profile = await getCreatorPageData(requestedSlug);
  if (!profile) notFound();
  if (decodeURIComponent(requestedSlug) !== profile.maker.slug) {
    permanentRedirect(`/creators/${encodeURIComponent(profile.maker.slug)}`);
  }

  const maker = profile.maker;
  const userId = await getSessionUserId();
  const [products, discussions, productBadges] = await Promise.all([
    dbListProducts({ ownerWorkspaceId: maker.id, pageSize: 24, sort: "newest" }),
    dbGetCreatorDiscussions(maker.slug, userId ?? undefined),
    dbListWorkspaceProductBadges(maker.id, 6),
  ]);

  const badges: CreatorBadge[] = [];
  if (maker.verified) {
    badges.push({
      label: "سازنده تأییدشده",
      description: "هویت این سازنده توسط رواج بررسی و تأیید شده است.",
      kind: "license",
    });
  }
  if (maker.plusBadge) {
    badges.push({
      label: "رواج پلاس",
      description: "این سازنده عضو رواج پلاس است.",
      kind: "badge",
    });
  }
  for (const badge of productBadges) {
    const type = badge.type?.trim() ?? "";
    badges.push({
      label: badge.title,
      description: badge.description || `این نشان در محصولات عمومی ${maker.displayName} در رواج ثبت شده است.`,
      kind: type === "مجوز" || type === "گواهی" ? "license" : type === "افتخار" ? "award" : "badge",
      imageUrl: badge.imageUrl,
    });
  }

  const makerUrl = `${SITE_URL}/creators/${encodeURIComponent(maker.slug)}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        url: makerUrl,
        name: `${maker.displayName} | رواج`,
        description: getMakerSeoDescription(profile),
        inLanguage: "fa-IR",
        mainEntity: {
          "@type": maker.type === "organization" ? "Organization" : "Person",
          name: maker.displayName,
          url: makerUrl,
          description: getMakerSeoDescription(profile),
          image: toAbsolutePublicUrl(maker.avatarUrl, SITE_URL) || undefined,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "محصولات", item: `${SITE_URL}/products` },
          { "@type": "ListItem", position: 3, name: maker.displayName, item: makerUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <AnalyticsTracker eventType="CREATOR_VIEW" entityType="workspace" entityId={maker.id} entitySlug={maker.slug} />
      <CreatorPageClient profile={profile} products={products} discussions={discussions} badges={badges} />
    </>
  );
}
