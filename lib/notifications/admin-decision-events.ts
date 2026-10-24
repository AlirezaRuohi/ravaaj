import { prisma } from "@/lib/db/prisma";
import { emitNotificationEvent } from "@/lib/notifications/events";
import { resolveReviewRecipients, reviewEventType } from "@/lib/notifications/business-events";
import type { ReviewEntityKind } from "@/lib/notifications/business-events";

type Decision = { entity: string; id: string; beforeStatus: string; afterStatus: string; actionId: string; decisionType?: string; actorAdminId?: string; publicMessage?: string };
const str = (value: unknown) => typeof value === "string" ? value.trim() : "";
const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export async function emitAdminDecisionNotice(input: Decision) {
  if (input.beforeStatus === input.afterStatus && !["reject", "request_edit", "request_changes"].includes(input.decisionType ?? "")) return false;
  const kind: ReviewEntityKind | null = input.entity === "products" ? "product" : input.entity === "needs" ? "need" : input.entity === "campaigns" ? "campaign" : null;
  let type = kind ? reviewEventType(kind, input.afterStatus) : null;
  let title = "";
  let ownerUserId: string | null = null;
  let ownerWorkspaceId: string | null = null;
  let entityType: string | null = kind;
  let entitySlug: string | null = null;
  let targetHref = "/me?view=account";
  if (kind === "product") {
    const row = await prisma.product.findUnique({where:{id:input.id},select:{title:true,slug:true,creatorId:true,ownerWorkspaceId:true,createdByUserId:true}});
    if(!row)return false;
    title=row.title;entitySlug=row.slug;ownerUserId=row.creatorId??row.createdByUserId;ownerWorkspaceId=row.ownerWorkspaceId;
    targetHref=`/me/products/${encodeURIComponent(row.slug)}`;
  } else if(kind==="need") {
    const row=await prisma.need.findUnique({where:{id:input.id},select:{title:true,slug:true,authorUserId:true,ownerWorkspaceId:true,createdByUserId:true}});
    if(!row)return false;
    title=row.title;entitySlug=row.slug;ownerUserId=row.authorUserId??row.createdByUserId;ownerWorkspaceId=row.ownerWorkspaceId;
    targetHref=`/me/needs/${encodeURIComponent(row.slug)}`;
  } else if(kind==="campaign") {
    const row=await prisma.campaign.findUnique({where:{id:input.id},select:{title:true,slug:true,creatorId:true,ownerWorkspaceId:true,createdByUserId:true}});
    if(!row)return false;
    title=row.title;entitySlug=row.slug;ownerUserId=row.creatorId??row.createdByUserId;ownerWorkspaceId=row.ownerWorkspaceId;
    targetHref=`/me/campaigns/${encodeURIComponent(row.slug)}`;
  } else if(input.entity==="productEditRequests") {
    const row=await prisma.adminRecord.findFirst({where:{entity:"productEditRequests",recordId:input.id},select:{data:true}});
    if(!row)return false;
    const data=record(row.data), contentType=str(data.contentType);
    const slug=str(data.contentSlug??data.productSlug??data.needSlug??data.campaignSlug);
    type=input.afterStatus==="rejected"?"content.edit.review.rejected"
      :["needs_edit","needs_changes"].includes(input.afterStatus)?"content.edit.review.needs_changes"
      :["approved","published"].includes(input.afterStatus)?"content.edit.review.approved":null;
    title=str(data.title)||"درخواست ویرایش";ownerUserId=str(data.ownerUserId)||null;
    entityType=["product","need","campaign"].includes(contentType)?contentType:"product";entitySlug=slug||null;
    if(slug)targetHref=`/me/${contentType==="need"?"needs":contentType==="campaign"?"campaigns":"products"}/${encodeURIComponent(slug)}`;
  } else if(input.entity==="organizations") {
    const row=await prisma.workspace.findUnique({where:{id:input.id},select:{displayName:true,createdByUserId:true}});
    if(!row)return false;
    title=row.displayName;ownerUserId=row.createdByUserId;ownerWorkspaceId=input.id;entityType=null;
    if(["verify_settlement","reject_settlement"].includes(input.decisionType??""))type=`identity.settlement.review.${input.afterStatus==="verified"?"approved":"rejected"}`;
    else if(input.decisionType==="verify")type="identity.creator.review.approved";
  } else if(input.entity==="creators") {
    const row=await prisma.creator.findUnique({where:{id:input.id},select:{brandName:true,userId:true,workspaceId:true,metadata:true}});
    if(!row)return false;
    title=row.brandName;ownerUserId=row.userId||str(record(row.metadata).requestedByUserId)||null;ownerWorkspaceId=row.workspaceId;entityType=null;
    if(["verify_settlement","reject_settlement"].includes(input.decisionType??""))type=`identity.settlement.review.${input.afterStatus==="verified"?"approved":"rejected"}`;
    else if(input.decisionType==="verify")type="identity.creator.review.approved";
  } else return false;
  if(!type)return false;
  const recipients=await prisma.$transaction(tx=>resolveReviewRecipients(tx,{ownerUserId,ownerWorkspaceId}));
  if(!recipients.length){console.warn("Admin decision notification has no recipients",{entity:input.entity,id:input.id,actionId:input.actionId});return false;}
  await emitNotificationEvent({eventKey:`admin-review:${input.actionId}`,type,entityType,entityId:input.id,entitySlug,ownerUserId:ownerUserId??recipients[0].id,
    actorAdminId:input.actorAdminId??null,
    payload:{title,publicReason:input.publicMessage?.trim()||null,previousStatus:input.beforeStatus,status:input.afterStatus,targetHref},
    recipients});
  return true;
}
