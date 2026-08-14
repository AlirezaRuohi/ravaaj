import { redirect } from "next/navigation";

type EditPageParams = { id?: string };
type EditPageProps = { params: EditPageParams | Promise<EditPageParams> };

export default async function Page({ params }: EditPageProps) {
  const resolvedParams = await params;
  const id = encodeURIComponent(String(resolvedParams?.id ?? ""));
  redirect(`/admin/needs/${id}/edit`);
}
