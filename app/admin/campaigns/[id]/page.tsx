import { ContentAdminClient } from "../../_components/ContentAdminClient";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  return <ContentAdminClient entity="campaigns" initialId={id} mode="detail" />;
}
