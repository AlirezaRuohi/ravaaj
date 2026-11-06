import { redirect } from "next/navigation";
import { BlogAdminClient } from "@/app/blog-admin/_components/BlogAdminClient";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export default async function EditAdminArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!hasPermission(session, "articles.manage")) redirect("/403");
  const { id } = await params;
  return <BlogAdminClient mode="edit" id={id} basePath="/admin/articles" canPublish={hasPermission(session, "articles.publish")} />;
}
