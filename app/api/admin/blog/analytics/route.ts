import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getArticleAnalytics } from "@/lib/blog/article-analytics";
import { databaseFailure } from "@/lib/db/error-policy";

export const dynamic="force-dynamic";
export async function GET(request:Request){
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"ابتدا وارد پنل مدیریت شوید."},{status:401});
  if(!hasPermission(session,["articles.view","articles.manage"])){
    return NextResponse.json({error:"مجوز مشاهده آمار مقالات ندارید."},{status:403});
  }
  const id=new URL(request.url).searchParams.get("articleId")?.trim()||undefined;
  if(id && !/^BLOG-[\w-]{1,100}$/.test(id))return NextResponse.json({error:"شناسه مقاله نامعتبر است."},{status:400});
  try {
    const data=await getArticleAnalytics({articleId:id});
    if(!data)return NextResponse.json({error:"مقاله پیدا نشد."},{status:404});
    return NextResponse.json({data},{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){
    const failure=databaseFailure(error);
    if(failure)return NextResponse.json({error:failure.body.message},{status:failure.status});
    console.error("[article-analytics] aggregation failed",error instanceof Error?error.name:"unknown");
    return NextResponse.json({error:"دریافت آمار مقالات در دسترس نیست."},{status:503});
  }
}
