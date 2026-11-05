import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ workspace?: string | string[] }>;
};

export default async function CreatorCampaignManagementPage({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const workspace = Array.isArray(query.workspace) ? query.workspace[0] : query.workspace;
  const destination = new URLSearchParams({ view: "campaigns" });
  if (slug?.trim()) destination.set("manage", slug.trim());
  if (workspace?.trim()) destination.set("workspace", workspace.trim());
  redirect(`/me?${destination.toString()}`);
}
