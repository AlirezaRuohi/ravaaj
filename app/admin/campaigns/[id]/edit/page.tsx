import { ContentAdminClient } from "../../../_components/ContentAdminClient";

type EditPageParams = { id?: string };
type EditPageProps = { params: EditPageParams | Promise<EditPageParams> };

export default async function Page({ params }: EditPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  return <ContentAdminClient entity="campaigns" initialId={id} mode="edit" />;
}
