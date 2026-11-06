import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { transitionBlogArticle } from "@/lib/blog/article-store";
import { ARTICLE_ACTIONS, needsPublishingPrivilege } from "@/lib/blog/article-workflow";
import { databaseFailure } from "@/lib/db/error-policy";
import { getClientIp } from "@/lib/security/rate-limit";

export const dynamic="force-dynamic";
const schema=z.object({
  action:z.enum(ARTICLE_ACTIONS),
  scheduledAt:z.string().trim().max(50).nullable().optional(),
  reason:z.string().trim().max(1200).optional(),
}).strict();
const respond=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  const origin=request.headers.get("origin");
  const host=request.headers.get("x-forwarded-host")||request.headers.get("host");
  if(origin && (!host || (()=>{try{return new URL(origin).host!==host;}catch{return true;}})()))return respond({error:"مبدأ درخواست معتبر نیست."},403);
  const session=await getAdminSession();
  if(!session)return respond({error:"ابتدا وارد پنل مدیریت شوید."},401);
  if(!hasPermission(session,"articles.manage"))return respond({error:"مجوز مدیریت مقالات ندارید."},403);
  const input=schema.safeParse(await request.json().catch(()=>null));
  if(!input.success)return respond({error:"درخواست تغییر وضعیت معتبر نیست.",fields:input.error.flatten().fieldErrors},400);
  if(needsPublishingPrivilege(input.data.action)&&!hasPermission(session,"articles.publish")){
    return respond({error:"مجوز بررسی و انتشار مقالات برای شما فعال نیست.",required_permissions:["articles.publish"]},403);
  }
  try{
    const {id}=await params;
    const data=await transitionBlogArticle(id,input.data.action,input.data,{
      actorAdminId:session.adminId,actorEmail:session.email,
      ipAddress:getClientIp(request),userAgent:request.headers.get("user-agent")??undefined,
    });
    return respond({data,message:"وضعیت مقاله با ثبت تاریخچه به‌روز شد."});
  }catch(error){
    const db=databaseFailure(error);
    if(db)return respond({error:db.body.message},db.status);
    const message=error instanceof Error?error.message:"";
    if(message==="مقاله پیدا نشد.")return respond({error:message},404);
    if(message.startsWith("این انتقال")||message.startsWith("تاریخ")||message.startsWith("زمان انتشار"))return respond({error:message},400);
    if(message.includes("هم‌زمان"))return respond({error:message},409);
    console.error("[article-workflow] error",error);
    return respond({error:"تغییر وضعیت مقاله انجام نشد."},500);
  }
}
