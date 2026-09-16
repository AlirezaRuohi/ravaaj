import { BlogAdminClient } from "@/app/admin/_components/BlogAdminClient";

export default async function EditBlogArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BlogAdminClient mode="edit" id={id} />;
}
