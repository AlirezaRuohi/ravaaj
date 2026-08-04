import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function LegacyCreatorCampaignDetailPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(`/me?view=campaigns&manage=${encodeURIComponent(slug)}`);
}
