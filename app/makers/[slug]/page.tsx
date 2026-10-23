import { notFound, permanentRedirect } from "next/navigation";
import { getPublicMakerIdentity } from "@/lib/public-profiles/makers";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export default async function LegacyMakerRedirect({ params }: Props) {
  const { slug } = await params;
  const maker = await getPublicMakerIdentity(slug);
  if (!maker) notFound();
  permanentRedirect(`/creators/${encodeURIComponent(maker.slug)}`);
}
