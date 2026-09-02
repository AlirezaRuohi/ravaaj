import type { Metadata } from "next";
import { cache, type ReactNode } from "react";
import { notFound } from "next/navigation";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import { getPublicMakerProfile } from "@/lib/public-profiles/makers";
import MakerProfileClient from "./MakerProfileClient";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

// Prisma calls are not automatically memoized by Next.js. React cache keeps
// metadata generation and the page render on one shared public-profile read.
const getMakerPageData = cache((slug: string) => getPublicMakerProfile(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getMakerPageData((await params).slug);
  if (!profile) return { title: "سازنده پیدا نشد | رواج" };
  const maker = profile.maker;
  return {
    title: `${maker.displayName} | رواج`,
    description: maker.headline || maker.bio || `محصولات، نیازها و همراهی‌های ${maker.displayName} در رواج`,
  };
}

export default async function MakerPage({ params }: Props) {
  const profile = await getMakerPageData((await params).slug);
  if (!profile) notFound();
  const linkedTeamMemberCount = profile.team.filter((member) => member.destination).length;
  const profileContent: ReactNode = <MakerProfileClient profile={profile} linkedTeamMemberCount={linkedTeamMemberCount} />;

  return (
    <>
      <AnalyticsTracker eventType="CREATOR_VIEW" entityType="workspace" entityId={profile.maker.id} entitySlug={profile.maker.slug} />
      {profileContent}
    </>
  );
}
