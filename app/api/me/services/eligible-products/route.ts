import { NextResponse } from "next/server";
import { Prisma, ReviewStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { prisma } from "@/lib/db/prisma";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  const userId=await getSessionUserId();
  if(!userId)return NextResponse.json({ok:false,message:"ابتدا وارد حساب شو."},{status:401});
  const params=new URL(request.url).searchParams;
  const workspaceId=params.get("workspaceId")?.trim()||"";
  if(!workspaceId||workspaceId.length>120)return NextResponse.json({ok:false,message:"فضای کاری را انتخاب کن."},{status:400});
  const member=await getWorkspaceMembership(userId,workspaceId);
  if(!member||member.status!=="active"||member.workspace.status!=="active")
    return NextResponse.json({ok:false,message:"به این فضای کاری دسترسی نداری."},{status:403});
  const q=(params.get("q")||"").trim().slice(0,100).replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/\u200c/g," ");
  const selected=params.get("selected")?.trim()||"";
  if(selected.length>160)return NextResponse.json({ok:false,message:"شناسه محصول معتبر نیست."},{status:400});
  const page=Math.max(1,Math.min(10000,Number.parseInt(params.get("page")||"1",10)||1));
  const owner:Prisma.ProductWhereInput=member.workspace.type==="personal"
    ? {OR:[{ownerWorkspaceId:workspaceId},{AND:[{ownerWorkspaceId:null},{OR:[{creatorId:userId},{createdByUserId:userId}]}]}]}
    : {ownerWorkspaceId:workspaceId};
  const where:Prisma.ProductWhereInput={AND:[
    owner,{status:ReviewStatus.published},
    ...(q?[{OR:[{title:{contains:q,mode:"insensitive" as const}},{slug:{contains:q,mode:"insensitive" as const}},{creatorName:{contains:q,mode:"insensitive" as const}}]}]:[]),
    ...(selected?[{OR:[{id:selected},{slug:selected}]}]:[])
  ]};
  const [items,total]=await Promise.all([
    prisma.product.findMany({where,select:{id:true,title:true,slug:true},orderBy:{updatedAt:"desc"},skip:selected?0:(page-1)*20,take:selected?1:20}),
    prisma.product.count({where}),
  ]);
  return NextResponse.json({ok:true,items,total,hasMore:!selected&&page*20<total},{headers:{"Cache-Control":"private, no-store"}});
}
