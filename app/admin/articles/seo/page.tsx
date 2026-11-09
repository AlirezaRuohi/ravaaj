import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { ArticleSeoAuditDashboard } from "@/components/blog/ArticleSeoAuditDashboard";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, title: "ارزیابی سئوی مقالات | پنل رواج" };

export default async function ArticleSeoPage() {
  const session = await getAdminSession();
  if (!hasPermission(session, ["articles.view", "articles.manage"])) redirect("/403");
  return <ArticleSeoAuditDashboard />;
}
