import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { Prisma, VerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { persistNotificationEvent } from "@/lib/notifications/events";
import { resolveReviewRecipients, kickNotificationDispatch } from "@/lib/notifications/business-events";

export const dynamic = "force-dynamic";
const send = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const obj = (v: unknown): Record<string,unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string,unknown> : {};
const strFromMetadata=(value:unknown,key:string)=>{const v=obj(value)[key];return typeof v==="string"&&v.trim()?v.trim():null;};
const canReview = (session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>, scope: string) =>
  hasPermission(session, scope === "settlement" ? "organizations.manage_payout" : "organizations.verify");

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return send({ error: "ابتدا وارد پنل مدیریت شو." }, 401);
  const params = new URL(request.url).searchParams;
  const scope = params.get("scope") === "settlement" ? "settlement" : "identity";
  if (!canReview(session, scope)) return send({ error: "مجوز مشاهده این درخواست‌ها را نداری." }, 403);
  const status = params.get("status") || "pending";
  const page = Math.max(1, Math.min(1000, Number(params.get("page")) || 1));
  const pageSize = 20;
  const q = params.get("q")?.trim().slice(0, 120) || "";
  if (scope === "settlement") {
    if (!["pending","verified","rejected","unverified","all"].includes(status)) return send({ error: "فیلتر نامعتبر است." }, 400);
    const where: Prisma.PayoutAccountWhereInput = {
      ...(status !== "all" ? { status: status as VerificationStatus } : {}),
      ...(q ? { OR: [{ holderName: { contains: q, mode: "insensitive" } }, { iban: { contains: q, mode: "insensitive" } }, { workspace: { is: { displayName: { contains: q, mode: "insensitive" } } } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      prisma.payoutAccount.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, include: { workspace: { select: { type: true, displayName: true } } } }),
      prisma.payoutAccount.count({ where }),
    ]);
    return send({ scope, total, page, pageSize, items: rows.map(row => ({
      id: row.id, kind: row.workspace.type, title: row.workspace.displayName, holderName: row.holderName,
      ibanMasked: row.iban.slice(0, 4) + "••••" + row.iban.slice(-4), status: row.status, updatedAt: row.updatedAt,
      lastReason: String(obj(row.metadata).rejectionReason ?? ""),
    })) });
  }
  if (!["pending","verified","rejected","all"].includes(status)) return send({ error: "فیلتر نامعتبر است." }, 400);
  const where: Prisma.CreatorWhereInput = {
    ...(status !== "all" ? { verification: status } : {}),
    ...(q ? { OR: [
      { id: { contains: q, mode: "insensitive" } },
      { brandName: { contains: q, mode: "insensitive" } },
      { user: { is: { name: { contains: q, mode: "insensitive" } } } },
      { user: { is: { phone: { contains: q } } } },
      { workspace: { is: { displayName: { contains: q, mode: "insensitive" } } } },
    ] } : {}),
  };
  const [rows,total] = await Promise.all([
    prisma.creator.findMany({
      where,orderBy:{updatedAt:"desc"},skip:(page-1)*pageSize,take:pageSize,
      include:{user:{select:{id:true,name:true,phone:true,email:true,city:true,phoneVerifiedAt:true,emailVerifiedAt:true}},workspace:{include:{organization:true}}},
    }),prisma.creator.count({where}),
  ]);
  return send({ scope,total,page,pageSize,items:rows.map(row=>({
    id:row.id,kind:row.workspace?.type??"personal",title:row.workspace?.displayName??row.user?.name??row.brandName,
    phone:row.user?.phone??null,email:row.user?.email??null,phoneVerified:Boolean(row.user?.phoneVerifiedAt),emailVerified:Boolean(row.user?.emailVerifiedAt),
    city:row.workspace?.organization?.city??row.user?.city??null,status:row.verification,
    updatedAt:row.updatedAt,lastReason:String(obj(row.metadata).verificationDecisionReason??""),
    requestedAt:String(obj(row.metadata).requestedAt??row.updatedAt.toISOString()),
  }))});
}

export async function PATCH(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return send({ error: "درخواست از مبدأ معتبر نیست." }, 403);
  const session = await getAdminSession();
  if (!session) return send({error:"ابتدا وارد پنل مدیریت شو."},401);
  const body = await request.json().catch(()=>null) as {scope?:string;id?:string;action?:string;reason?:string}|null;
  const scope = body?.scope === "settlement" ? "settlement" : "identity";
  if (!canReview(session,scope)) return send({error:"مجوز ثبت تصمیم را نداری."},403);
  const limited=await consumeRateLimit({namespace:"admin-verification-review",identifier:session.adminId,limit:60,windowSeconds:600});
  if(!limited.allowed)return rateLimitResponse(limited.retryAfter);
  const id=body?.id?.trim().slice(0,180)||"";
  const action=body?.action||"";
  const reason=body?.reason?.trim().slice(0,1000)||"";
  if(!id||!["approve","reject","request_changes"].includes(action))return send({error:"درخواست نامعتبر است."},400);
  if(action!=="approve"&&reason.length<8)return send({error:"برای رد یا درخواست اصلاح، دلیل حداقل ۸ کاراکتری لازم است."},400);
  if(scope==="settlement"&&action==="request_changes")return send({error:"برای حساب تسویه، تأیید یا رد را انتخاب کن."},400);

  try {
    const result=await prisma.$transaction(async tx=>{
      if(scope==="settlement"){
        const before=await tx.payoutAccount.findUnique({where:{id}});
        if(!before||before.status!==VerificationStatus.pending)return null;
        const status=action==="approve"?VerificationStatus.verified:VerificationStatus.rejected;
        const updated=await tx.payoutAccount.updateMany({where:{id,status:VerificationStatus.pending},data:{
          status,verifiedAt:action==="approve"?new Date():null,
          metadata:{...obj(before.metadata),reviewedBy:session.adminId,reviewedAt:new Date().toISOString(),rejectionReason:action==="approve"?null:reason} as Prisma.InputJsonValue,
        }});
        if(!updated.count)return null;
        await appendAdminAudit(tx,{actorAdminId:session.adminId,actorEmail:session.email},{
          actionType:"settlement_account_"+action,targetEntity:"payout_accounts",targetId:id,
          before:{status:before.status},after:{status},reason,
        });
        const recipients = await resolveReviewRecipients(tx,{ownerWorkspaceId:before.workspaceId});
        if(recipients.length){
          await persistNotificationEvent(tx,{
            eventKey:`settlement-review:${id}:${before.updatedAt.getTime()}:${status}`,
            type:`identity.settlement.review.${action==="approve"?"approved":"rejected"}`,
            entityId:id,
            ownerUserId:recipients[0].id,
            actorAdminId:session.adminId,
            payload:{title:"حساب تسویه",publicReason:action==="approve"?null:reason,targetHref:"/me?view=account"},
            recipients,
          });
        }
        return {status};
      }
      const before=await tx.creator.findUnique({where:{id},include:{workspace:{include:{organization:true}}}});
      if(!before||before.verification!=="pending")return null;
      if(action==="approve"){
        const meta=obj(before.metadata);
        const actorId=String(meta.requestedByUserId??before.userId??before.workspace?.createdByUserId??"");
        const user=actorId?await tx.user.findUnique({where:{id:actorId},select:{name:true,city:true,phoneVerifiedAt:true,emailVerifiedAt:true}}):null;
        if(!user?.phoneVerifiedAt||!user.emailVerifiedAt)throw new Error("شماره موبایل و ایمیل درخواست‌کننده باید تأیید شده باشند.");
        if(before.workspace?.type==="organization"){
          if(!before.workspace.displayName.trim()||!before.workspace.organization?.organizationType||!before.workspace.organization.city?.trim())throw new Error("اطلاعات سازمانی کامل نیست.");
        }else if(!user.name?.trim()||!user.city?.trim())throw new Error("نام و شهر کاربر کامل نیست.");
      }
      const status=action==="approve"?"verified":"rejected";
      const updated=await tx.creator.updateMany({where:{id,verification:"pending"},data:{
        status:action==="approve"?"active":"rejected",verification:status,
        metadata:{...obj(before.metadata),verificationDecision:action,verificationDecisionReason:reason,verificationReviewedAt:new Date().toISOString(),verificationReviewedBy:session.adminId} as Prisma.InputJsonValue,
      }});
      if(!updated.count)return null;
      if(action==="approve"&&before.workspace?.type==="organization")await tx.organizationProfile.updateMany({where:{workspaceId:before.workspace.id},data:{verificationStatus:VerificationStatus.verified,verifiedAt:new Date()}});
      await appendAdminAudit(tx,{actorAdminId:session.adminId,actorEmail:session.email},{
        actionType:"creator_verification_"+action,targetEntity:"creators",targetId:id,
        before:{verification:before.verification,status:before.status},after:{verification:status},reason,
      });
      const requestUserId=strFromMetadata(before.metadata,"requestedByUserId");
      const recipients=await resolveReviewRecipients(tx,{
        ownerUserId:before.userId??requestUserId,
        ownerWorkspaceId:before.workspaceId,
      });
      if(recipients.length){
        await persistNotificationEvent(tx,{
          eventKey:`creator-review:${id}:${before.updatedAt.getTime()}:${action}`,
          type:`identity.creator.review.${action==="approve"?"approved":action==="request_changes"?"needs_changes":"rejected"}`,
          entityId:id,
          ownerUserId:before.userId??requestUserId??recipients[0].id,
          actorAdminId:session.adminId,
          payload:{title:before.brandName,publicReason:action==="approve"?null:reason,targetHref:"/me?view=account"},
          recipients,
        });
      }
      return {status};
    },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted});
    if(!result)return send({error:"این درخواست قبلاً رسیدگی شده است؛ فهرست را به‌روزرسانی کن."},409);
    await kickNotificationDispatch();
    return send({ok:true,message:"تصمیم ذخیره و در سابقه ممیزی ثبت شد.",...result});
  }catch(error){return send({error:error instanceof Error?error.message:"ثبت تصمیم ناموفق بود."},400);}

  });
}
