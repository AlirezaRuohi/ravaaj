import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { saveAdminUpload } from "@/lib/admin/product-management";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime="nodejs";
export const dynamic="force-dynamic";
function sameOrigin(request:Request){
 const origin=request.headers.get("origin");
 if(!origin)return true;
 try{return new URL(origin).host===(request.headers.get("x-forwarded-host")||request.headers.get("host"));}catch{return false;}
}
export async function POST(request:Request){
  if(!sameOrigin(request))return NextResponse.json({error:"درخواست غیرمجاز است."},{status:403});
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"ورود مدیر الزامی است."},{status:401});
  if(!hasPermission(session,"articles.manage"))return NextResponse.json({error:"مجوز مدیریت مقاله ندارید."},{status:403});
  const quota=await consumeRateLimit({namespace:"admin-blog-images",identifier:session.adminId,limit:80,windowSeconds:3600});
  if(!quota.allowed)return rateLimitResponse(quota.retryAfter);
  const form=await request.formData().catch(()=>null);
  const file=form?.get("file");
  if(!(file instanceof File)||!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)||file.size>4*1024*1024){
    return NextResponse.json({error:"تصویر باید JPG، PNG، WebP یا GIF و حداکثر ۴ مگابایت باشد."},{status:400});
  }
  try{
    const extra={
      usage:"gallery",entityType:"admin",entityId:"blog-editor",
      title:String(form?.get("title")??file.name).slice(0,160),
      altText:String(form?.get("altText")??"").slice(0,250),
      caption:String(form?.get("caption")??"").slice(0,500),
    };
    const result=await saveAdminUpload(file,"image",extra);
    if(!result.ok)return NextResponse.json({error:result.error},{status:result.status});
    const stored = result.data as Record<string,unknown>;
    const url=String(stored.publicUrl??stored.url??"");
    if(!url||!(/^(https?:\/\/|\/(?!\/))/.test(url)))return NextResponse.json({error:"فایل ثبت شد اما نشانی عمومی در دسترس نیست."},{status:409});
    return NextResponse.json({data:{id:String(stored.id??""),url,publicUrl:url}},{status:201,headers:{"Cache-Control":"no-store"}});
  }catch(error){
    console.error("[admin:blog:image-upload] failed",error);
    return NextResponse.json({error:"آپلود تصویر مقاله ناموفق بود."},{status:500});
  }
}
