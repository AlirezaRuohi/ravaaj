import { redirect } from "next/navigation";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = encodeURIComponent(String(resolvedParams?.id ?? ""));
  redirect(`/admin/needs/${id}`);
}
