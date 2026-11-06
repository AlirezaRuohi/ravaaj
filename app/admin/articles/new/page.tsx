import { redirect } from "next/navigation";
import { BlogAdminClient } from "@/app/blog-admin/_components/BlogAdminClient";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export default async function NewAdminArticlePage() {
  const session = await getAdminSession();
  if (!hasPermission(session, "articles.manage")) redirect("/403");
  return <BlogAdminClient mode="new" basePath="/admin/articles" canPublish={hasPermission(session, "articles.publish")} />;
}
