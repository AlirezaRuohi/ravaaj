import { BlogAdminClient } from "@/app/blog-admin/_components/BlogAdminClient";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export default async function AdminArticlesPage() {
  const session = await getAdminSession();
  return <BlogAdminClient mode="list" basePath="/admin/articles" canWrite={hasPermission(session, "articles.manage")} />;
}
