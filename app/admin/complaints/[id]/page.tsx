import { SupportCaseAdminClient } from "../../_components/SupportCaseAdminClient";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));
  return <SupportCaseAdminClient kind="complaints" initialId={id} />;
}
