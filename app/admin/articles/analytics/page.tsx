import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { ArticleAnalyticsDashboard } from "@/components/blog/ArticleAnalyticsDashboard";

export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false},title:"آمار مقالات | پنل رواج"};

export default async function AdminArticleAnalyticsPage({searchParams}:{searchParams:Promise<{articleId?:string}>}){
  const session=await getAdminSession();
  if(!hasPermission(session,["articles.view","articles.manage"]))redirect("/403");
  const {articleId}=await searchParams;
  return <ArticleAnalyticsDashboard articleId={articleId}/>;
}
