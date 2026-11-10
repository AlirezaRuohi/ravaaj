import { redirect } from "next/navigation";

export default async function LegacyEditBlogArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/articles/${encodeURIComponent(id)}`);
}
