import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
export const dynamic = "force-dynamic";
export async function GET(request:Request){
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"ورود به پنل ضروری است."},{status:401});
  if(!hasPermission(session,["articles.manage","articles.view"]))return NextResponse.json({error:"مجوز مشاهده رسانه مقالات ندارید."},{status:403});
  const limit=Math.min(80,Math.max(1,Number(new URL(request.url).searchParams.get("limit"))||40));
  const media=await prisma.mediaAsset.findMany({
    where:{assetType:"image",storageAccess:"public",publicVisibility:"public",deletedAt:null,riskLevel:"low",reviewStatus:{notIn:["rejected","quarantined"]}},
    orderBy:{createdAt:"desc"},take:limit,
    select:{id:true,url:true,publicUrl:true,originalName:true,metadata:true,width:true,height:true,createdAt:true},
  });
  const result=media.map(m=>{
    const meta=m.metadata && !Array.isArray(m.metadata) && typeof m.metadata==="object" ? m.metadata as Record<string,unknown>:{};
    return {id:m.id,url:m.publicUrl||m.url,name:m.originalName,altText:String(meta.altText??"").slice(0,250),caption:String(meta.caption??"").slice(0,500),width:m.width,height:m.height};
  });
  return NextResponse.json({data:result},{headers:{"Cache-Control":"private, no-store"}});
}
