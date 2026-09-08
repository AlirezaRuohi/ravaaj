import type { ReactNode } from "react";
import PublicEntityContributors from "@/components/public-profiles/PublicEntityContributors";
import { getPublicEntityContributors } from "@/lib/public-profiles/entity-contributors";

export default async function ProductDetailLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const contributorData = await getPublicEntityContributors("product", slug).catch(() => null);

  return (
    <>
      {children}
      {contributorData ? (
        <PublicEntityContributors data={contributorData} entityLabel="محصول" />
      ) : null}
    </>
  );
}
