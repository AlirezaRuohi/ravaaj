import { UserDetailClient } from "../../_components/UserDetailClient";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));
  return <UserDetailClient id={id} />;
}
