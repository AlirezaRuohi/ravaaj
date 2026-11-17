import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export const dynamic = "force-dynamic";

type Task = { id:string;category:string;label:string;title:string;description:string;href:string;status:string;updatedAt:string;priority:"normal"|"high" };
type Source = { key:string;label:string;permission:string;href:string;entity?:string;statuses?:string[] };
const SOURCES:Source[]=[
  {key:"products",label:"محصول جدید",permission:"products.view",href:"/admin/products"},
  {key:"edits",label:"ویرایش محتوا",permission:"products.edit_review",href:"/admin/product-edits",entity:"productEditRequests",statuses:["submitted","in_review"]},
  {key:"needs",label:"نیاز و ایده",permission:"needs.view",href:"/admin/needs"},
  {key:"campaigns",label:"همراهی",permission:"campaigns.view",href:"/admin/campaigns"},
  {key:"identity",label:"احراز سازنده",permission:"organizations.verify",href:"/admin/creator-verifications"},
  {key:"settlement",label:"تأیید شبا",permission:"organizations.manage_payout",href:"/admin/creator-verifications?scope=settlement"},
  {key:"media",label:"رسانه",permission:"media.view",href:"/admin/media"},
  {key:"tickets",label:"تیکت",permission:"tickets.manage",href:"/admin/tickets"},
  {key:"reviewQueues",label:"صف قبلی",permission:"queues.view",href:"/admin/queues",entity:"reviewQueues",statuses:["open","assigned","in_review","escalated"]},
  {key:"comments",label:"دیدگاه",permission:"comments.view",href:"/admin/comments",entity:"comments",statuses:["pending_review","flagged","in_review"]},
  {key:"complaints",label:"شکایت",permission:"complaints.view",href:"/admin/complaints",entity:"complaints",statuses:["open","in_review","escalated"]},
  {key:"risks",label:"ریسک",permission:"risk.manage",href:"/admin/risks",entity:"riskFlags",statuses:["open","flagged","in_review","escalated"]},
  {key:"refunds",label:"بازپرداخت",permission:"refunds.update",href:"/admin/refunds",entity:"refunds",statuses:["requested","in_review","approved"]},
  {key:"manualPayments",label:"پرداخت دستی",permission:"payments.verify",href:"/admin/manual-payments",entity:"manualPayments",statuses:["pending_finance_review","in_review","suspicious"]},
  {key:"approvals",label:"تأیید دوم",permission:"roles.manage",href:"/admin/approvals",entity:"approvals",statuses:["pending"]},
];
const send=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
function make(c:Source,id:string,title:string,desc:string,status:string,updatedAt:Date,priority:"normal"|"high"="normal",href?:string):Task{
  return {id:c.key+":"+id,category:c.key,label:c.label,title,description:desc,href:href??c.href+"/"+encodeURIComponent(id),status,updatedAt:updatedAt.toISOString(),priority};
}
function high(risk:unknown):"normal"|"high"{return risk==="high"||risk==="critical"?"high":"normal";}
export async function GET(request:Request){
  const session=await getAdminSession();
  if(!session)return send({error:"ابتدا وارد پنل مدیریت شو."},401);
  if(!hasPermission(session,"queues.view"))return send({error:"مجوز مشاهده صف کاری را نداری."},403);
  const query=new URL(request.url).searchParams;
  const category=query.get("category")||"all";
  const page=Math.max(1,Math.min(200,Number(query.get("page"))||1));
  const pageSize=24;
  const needle=query.get("q")?.trim().slice(0,100)||"";
  const visible=SOURCES.filter(c=>hasPermission(session,c.permission));
  if(category!=="all"&&!visible.some(c=>c.key===category))return send({error:"دسته انتخاب‌شده مجاز نیست."},403);
  const active=visible.filter(c=>category==="all"||c.key===category);
  const tasks:Task[]=[];
  const counts:Record<string,number>={};
  const limit=page*pageSize;
  const jobs:Array<Promise<void>>=[];
  for(const c of active){
    if(c.key==="products")jobs.push((async()=>{
      // An approved scheduled launch is not awaiting a second editorial review.
      const searchCondition = needle
        ? Prisma.sql`AND (p.title ILIKE ${`%${needle}%`} OR p.slug ILIKE ${`%${needle}%`})`
        : Prisma.empty;
      const where = Prisma.sql`p.status = 'pending_review'
        AND COALESCE(p.metadata->>'launchDecision', '') <> 'scheduled'
        ${searchCondition}`;
      const [rows, counter] = await Promise.all([
        prisma.$queryRaw<Array<{id:string;title:string;creatorName:string|null;status:string;updatedAt:Date;riskLevel:string}>>(Prisma.sql`
          SELECT p.id, p.title, p."creatorName", p.status::text AS status, p."updatedAt", p."riskLevel"::text AS "riskLevel"
          FROM products p WHERE ${where} ORDER BY p."updatedAt" DESC, p.id ASC LIMIT ${limit}
        `),
        prisma.$queryRaw<Array<{total:bigint}>>(Prisma.sql`SELECT COUNT(*)::bigint AS total FROM products p WHERE ${where}`),
      ]);
      counts[c.key]=Number(counter[0]?.total??0);
      for(const r of rows)tasks.push(make(c,r.id,r.title,r.creatorName||"محصول جدید منتظر بررسی",r.status,r.updatedAt,high(r.riskLevel)));
    })());
    else if(c.key==="needs")jobs.push((async()=>{
      const where:Prisma.NeedWhereInput={status:"pending_review",...(needle?{OR:[{title:{contains:needle,mode:"insensitive"}},{slug:{contains:needle,mode:"insensitive"}}]}:{})};
      const [rows,count]=await Promise.all([prisma.need.findMany({where,select:{id:true,title:true,status:true,contentKind:true,updatedAt:true,riskLevel:true},orderBy:[{updatedAt:"desc"},{id:"asc"}],take:limit}),prisma.need.count({where})]);
      counts[c.key]=count;for(const r of rows)tasks.push(make(c,r.id,r.title,r.contentKind==="idea"?"ایده منتظر بررسی":"نیاز منتظر بررسی",r.status,r.updatedAt,high(r.riskLevel)));
    })());
    else if(c.key==="campaigns")jobs.push((async()=>{
      const where:Prisma.CampaignWhereInput={status:"pending_review",...(needle?{OR:[{title:{contains:needle,mode:"insensitive"}},{slug:{contains:needle,mode:"insensitive"}}]}:{})};
      const [rows,count]=await Promise.all([prisma.campaign.findMany({where,select:{id:true,title:true,status:true,updatedAt:true,riskLevel:true},orderBy:[{updatedAt:"desc"},{id:"asc"}],take:limit}),prisma.campaign.count({where})]);
      counts[c.key]=count;for(const r of rows)tasks.push(make(c,r.id,r.title,"همراهی نیازمند بررسی و انتشار",r.status,r.updatedAt,high(r.riskLevel)));
    })());
    else if(c.key==="identity")jobs.push((async()=>{
      const where:Prisma.CreatorWhereInput={verification:"pending",...(needle?{OR:[{brandName:{contains:needle,mode:"insensitive"}},{id:{contains:needle,mode:"insensitive"}}]}:{})};
      const [rows,count]=await Promise.all([prisma.creator.findMany({where,select:{id:true,brandName:true,updatedAt:true,workspace:{select:{displayName:true,type:true}}},orderBy:[{updatedAt:"desc"},{id:"asc"}],take:limit}),prisma.creator.count({where})]);
      counts[c.key]=count;for(const r of rows)tasks.push(make(c,r.id,r.workspace?.displayName||r.brandName,r.workspace?.type==="organization"?"احراز سازمان":"احراز حساب شخصی","pending",r.updatedAt,"high",c.href+"?focus="+encodeURIComponent(r.id)));
    })());
    else if(c.key==="settlement")jobs.push((async()=>{
      const where:Prisma.PayoutAccountWhereInput={status:"pending",...(needle?{OR:[{holderName:{contains:needle,mode:"insensitive"}},{workspace:{is:{displayName:{contains:needle,mode:"insensitive"}}}}]}:{})};
      const [rows,count]=await Promise.all([prisma.payoutAccount.findMany({where,select:{id:true,holderName:true,updatedAt:true,workspace:{select:{displayName:true}}},orderBy:[{updatedAt:"desc"},{id:"asc"}],take:limit}),prisma.payoutAccount.count({where})]);
      counts[c.key]=count;for(const r of rows)tasks.push(make(c,r.id,r.workspace.displayName,"بررسی شبا و نام صاحب حساب: "+r.holderName,"pending",r.updatedAt,"high",c.href));
    })());
    else if(c.key==="media")jobs.push((async()=>{
      const where:Prisma.MediaAssetWhereInput={reviewStatus:{in:["pending_review","flagged"]},deletedAt:null,...(needle?{OR:[{originalName:{contains:needle,mode:"insensitive"}},{id:{contains:needle,mode:"insensitive"}}]}:{})};
      const [rows,count]=await Promise.all([prisma.mediaAsset.findMany({where,select:{id:true,originalName:true,reviewStatus:true,updatedAt:true,riskLevel:true},orderBy:[{updatedAt:"desc"},{id:"asc"}],take:limit}),prisma.mediaAsset.count({where})]);
      counts[c.key]=count;for(const r of rows)tasks.push(make(c,r.id,r.originalName,"فایل در انتظار بررسی رسانه",r.reviewStatus,r.updatedAt,high(r.riskLevel)));
    })());
    else if(c.key==="tickets")jobs.push((async()=>{
      const where:Prisma.SupportTicketWhereInput={status:{in:["open","in_review","escalated"]},...(needle?{OR:[{subject:{contains:needle,mode:"insensitive"}},{id:{contains:needle,mode:"insensitive"}}]}:{})};
      const [rows,count]=await Promise.all([prisma.supportTicket.findMany({where,select:{id:true,subject:true,status:true,updatedAt:true},orderBy:[{updatedAt:"desc"},{id:"asc"}],take:limit}),prisma.supportTicket.count({where})]);
      counts[c.key]=count;for(const r of rows)tasks.push(make(c,r.id,r.subject,"تیکت در انتظار پاسخ ادمین",r.status,r.updatedAt));
    })());
    else if(c.entity)jobs.push((async()=>{
      const where:Prisma.AdminRecordWhereInput={entity:c.entity,status:{in:c.statuses}};
      const [rows,count]=await Promise.all([prisma.adminRecord.findMany({where,select:{recordId:true,data:true,status:true,riskLevel:true,updatedAt:true},orderBy:[{updatedAt:"desc"},{recordId:"asc"}],take:needle?limit*3:limit}),prisma.adminRecord.count({where})]);
      const mapped=rows.filter(r=>!needle||[r.recordId,...["title","name","contentTitle","subject"].map(k=>String(obj(r.data)[k]??""))].join(" ").toLocaleLowerCase("fa-IR").includes(needle.toLocaleLowerCase("fa-IR")));
      counts[c.key]=needle?mapped.length:count;
      for(const r of mapped.slice(0,limit)){const meta=obj(r.data);tasks.push(make(c,r.recordId,String(meta.title??meta.subject??meta.name??r.recordId),String(meta.contentType??meta.description??"پرونده منتظر رسیدگی"),r.status||"pending",r.updatedAt,high(r.riskLevel)));}
    })());
  }
  const results=await Promise.allSettled(jobs);
  const failedCategories=results.flatMap((result,index)=>{
    if(result.status==="fulfilled")return [];
    const source=active[index];
    console.error("[admin:work-queue] category read failed",{category:source?.key,error:result.reason});
    return source?[source.key]:[];
  });
  if(active.length>0&&failedCategories.length===active.length){
    return send({error:"دریافت همه بخش‌های صف کاری ناموفق بود. دوباره تلاش کن.",failedCategories},503);
  }
  tasks.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
  const total=Object.values(counts).reduce((n,v)=>n+v,0);
  return send({items:tasks.slice((page-1)*pageSize,page*pageSize),page,pageSize,total,counts,categories:visible.map(c=>({key:c.key,label:c.label})),degraded:failedCategories.length>0,failedCategories});
}
