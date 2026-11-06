import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArticleRichContent } from "@/components/blog/ArticleRichContent";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { getAdminBlogArticle, getBlogArticleCoverPath } from "@/lib/blog/article-store";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export const metadata={robots:{index:false,follow:false},title:"پیش‌نمایش خصوصی مقاله | رواج"};
export default async function ArticlePreviewPage({params}:{params:Promise<{id:string}>}){
  const session=await getAdminSession();
  if(!hasPermission(session,["articles.view","articles.manage"]))redirect("/403");
  const {id}=await params;
  const article=await getAdminBlogArticle(id);
  if(!article)notFound();
  return <main dir="rtl" lang="fa" className="mx-auto max-w-4xl space-y-8 px-4 py-10">
    <header className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <p className="text-sm font-black text-amber-900">پیش‌نمایش خصوصی مقاله • این نسخه عمومی یا ایندکس نمی‌شود.</p>
      <div className="mt-3 flex gap-3 text-xs font-bold text-amber-800">
        <span>وضعیت: {article.status}</span><Link className="underline" href={`/admin/articles/${encodeURIComponent(article.id)}`}>بازگشت به ویرایش</Link>
      </div>
    </header>
    <article className="rounded-3xl bg-white p-5 shadow-sm sm:p-10">
      <header className="mb-8"><h1 className="text-3xl font-black leading-relaxed text-slate-900">{article.title}</h1><p className="mt-4 text-slate-600">{article.excerpt}</p></header>
      <RuntimeImage src={getBlogArticleCoverPath(article)} alt={`کاور مقاله ${article.title}`} className="mb-8 aspect-[1200/630] w-full rounded-2xl object-cover"/>
      <ArticleRichContent document={article.richDocument}/>
    </article>
  </main>;
}
