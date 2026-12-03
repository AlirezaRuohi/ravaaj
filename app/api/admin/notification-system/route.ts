import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { NOTIFICATION_EVENT_CATALOG } from "@/lib/notifications/catalog";
import { dbReadUserDeliveryObservations } from "@/lib/data/notifications";

export const dynamic = "force-dynamic";
const MANAGE_PERMISSION = "settings.manage";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function json(data: unknown, init?: ResponseInit) {
  const headers=new Headers(init?.headers); headers.set("Cache-Control","private, no-store");
  return NextResponse.json(data,{...init,headers});
}
async function requireManager(){
  const session=await getAdminSession();
  if(!session) return null;
  return isSuperAdmin(session)||hasPermission(session,MANAGE_PERMISSION)?session:null;
}
function channelAllowed(value: unknown): value is "in_app"|"email"|"push" {
  return value==="in_app"||value==="email"||value==="push";
}
function eventAllowed(value: unknown): value is string {
  return typeof value==="string" && Object.prototype.hasOwnProperty.call(NOTIFICATION_EVENT_CATALOG,value);
}
function templateSettings(value: unknown){
  const row=object(value);
  return {
    version: Number.isInteger(row.version)?Number(row.version):1,
    title: typeof row.title==="string"?row.title:"",
    body: typeof row.body==="string"?row.body:"",
    pushTitle: typeof row.pushTitle==="string"?row.pushTitle:"",
    pushBody: typeof row.pushBody==="string"?row.pushBody:"",
  };
}

export async function GET(){
  const session=await requireManager();
  if(!session) return json({ok:false,message:"دسترسی مدیریت اعلان‌ها را نداری."},{status:403});
  const [policies,templates,deliveries,pending]=await Promise.all([
    prisma.notificationPolicy.findMany({
      where:{channel:{in:["in_app","email","push","sms"]}},
      select:{key:true,eventType:true,channel:true,enabled:true,defaultEnabled:true,updatedAt:true},
      orderBy:[{eventType:"asc"},{channel:"asc"}],
    }),
    prisma.notificationPolicy.findMany({
      where:{channel:"template"},
      select:{key:true,eventType:true,enabled:true,settings:true,updatedAt:true},
      orderBy:{eventType:"asc"},
    }),
    prisma.notificationDelivery.findMany({
      include:{event:{select:{type:true,entityType:true,entityId:true,occurredAt:true}}},
      orderBy:{createdAt:"desc"},
      take:80,
    }),
    prisma.backgroundJob.count({where:{type:"notification.dispatch",status:{in:["queued","running"]}}}),
  ]);
  const userDeliveries = deliveries.flatMap((row) =>
    row.channel === "in_app" && row.recipientType === "USER" && row.userId
      ? [{ id: row.id, userId: row.userId }] : [],
  );
  const observations = await dbReadUserDeliveryObservations(userDeliveries);
  const global:Record<string,boolean>={in_app:true,email:true,push:true,sms:false};
  for(const channel of ["in_app","email","push","sms"]){
    const row=policies.find((item)=>item.eventType==="*"&&item.channel===channel);
    if(row) global[channel]=row.enabled;
  }
  return json({
    ok:true,
    global,
    catalog:Object.entries(NOTIFICATION_EVENT_CATALOG).map(([type,def])=>({type,label:def.label,category:def.category})),
    policies,
    templates:templates.map((row)=>({eventType:row.eventType.replace(/^template:/,""),enabled:row.enabled,...templateSettings(row.settings),updatedAt:row.updatedAt.toISOString()})),
    queue:{pending},
    deliveries:deliveries.map((row)=>({
      id:row.id,eventType:row.event.type,channel:row.channel,status:row.status,recipientType:row.recipientType,
      recipientId:row.userId??row.adminId??row.recipientKey,skipReason:row.skipReason,attempts:row.attempts,maxAttempts:row.maxAttempts,
      nextAttemptAt:row.nextAttemptAt.toISOString(),createdAt:row.createdAt.toISOString(),lastError:row.lastError,
      acceptedAt:row.acceptedAt?.toISOString()??null,deliveredAt:row.deliveredAt?.toISOString()??null,providerMessageId:row.providerMessageId,
      entityType:row.event.entityType,entityId:row.event.entityId,
      observation:observations.get(row.id)??null,
    })),
    smsLocked:true,
  });
}

export async function POST(request:Request){
  const session=await requireManager();
  if(!session) return json({ok:false,message:"دسترسی مدیریت اعلان‌ها را نداری."},{status:403});
  const limited=await consumeRateLimit({namespace:"admin-notification-system",identifier:session.adminId,limit:80,windowSeconds:600});
  if(!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body=object(await request.json().catch(()=>({})));
  const action=String(body.action??"");
  const audit={actorAdminId:session.adminId,actorEmail:session.email};

  if(action==="set_global_channel"||action==="set_event_channel"){
    const channel=body.channel;
    if(!channelAllowed(channel)) return json({ok:false,message:"کانال معتبر نیست یا در این نسخه قفل است."},{status:400});
    const eventType=action==="set_global_channel"?"*":body.eventType;
    if(eventType!=="*"&&!eventAllowed(eventType)) return json({ok:false,message:"رویداد معتبر نیست."},{status:400});
    const enabled=body.enabled===true;
    const key=`${eventType}:${channel}`;
    const before=await prisma.notificationPolicy.findUnique({where:{eventType_channel:{eventType:String(eventType),channel}}});
    const row=await prisma.notificationPolicy.upsert({
      where:{eventType_channel:{eventType:String(eventType),channel}},
      create:{key,eventType:String(eventType),channel,enabled,defaultEnabled:enabled,settings:{source:"phase4-admin"} as Prisma.InputJsonValue,updatedByAdminId:session.adminId},
      update:{enabled,updatedByAdminId:session.adminId},
    });
    await writeAdminAudit(audit,{actionType:"notification_policy_update",targetEntity:"notificationPolicy",targetId:row.id,before,after:row});
    return json({ok:true,message:"سیاست اعلان ذخیره شد."});
  }

  if(action==="set_template"){
    const eventType=body.eventType;
    if(!eventAllowed(eventType)) return json({ok:false,message:"رویداد معتبر نیست."},{status:400});
    const current=await prisma.notificationPolicy.findUnique({where:{key:`template:${eventType}`}});
    const currentSettings=templateSettings(current?.settings);
    const settings={
      version:currentSettings.version+1,
      title:typeof body.title==="string"?body.title.trim().slice(0,180):currentSettings.title,
      body:typeof body.body==="string"?body.body.trim().slice(0,2000):currentSettings.body,
      pushTitle:typeof body.pushTitle==="string"?body.pushTitle.trim().slice(0,120):currentSettings.pushTitle,
      pushBody:typeof body.pushBody==="string"?body.pushBody.trim().slice(0,300):currentSettings.pushBody,
    };
    const row=await prisma.notificationPolicy.upsert({
      where:{key:`template:${eventType}`},
      create:{key:`template:${eventType}`,eventType:`template:${eventType}`,channel:"template",enabled:true,defaultEnabled:false,settings:settings as Prisma.InputJsonValue,updatedByAdminId:session.adminId},
      update:{settings:settings as Prisma.InputJsonValue,enabled:true,updatedByAdminId:session.adminId},
    });
    await writeAdminAudit(audit,{actionType:"notification_template_publish",targetEntity:"notificationPolicy",targetId:row.id,before:current,after:row});
    return json({ok:true,message:"نسخهٔ جدید قالب منتشر شد.",version:settings.version});
  }

  if(action==="set_dispatch_paused"){
    const paused=body.paused===true;
    const before=await prisma.notificationPolicy.findUnique({where:{eventType_channel:{eventType:"*",channel:"dispatch"}}});
    const row=await prisma.notificationPolicy.upsert({
      where:{eventType_channel:{eventType:"*",channel:"dispatch"}},
      create:{key:"*:dispatch",eventType:"*",channel:"dispatch",enabled:!paused,defaultEnabled:true,settings:{source:"phase5-operations"} as Prisma.InputJsonValue,updatedByAdminId:session.adminId},
      update:{enabled:!paused,updatedByAdminId:session.adminId},
    });
    await writeAdminAudit(audit,{actionType:"notification_dispatch_pause",targetEntity:"notificationPolicy",targetId:row.id,before,after:row});
    return json({ok:true,message:paused?"پردازش صف اعلان متوقف شد.":"پردازش صف اعلان فعال شد."});
  }

  if(action==="retry_delivery"){
    const id=typeof body.id==="string"?body.id:"";
    const delivery=await prisma.notificationDelivery.findUnique({where:{id},include:{event:true}});
    if(!delivery||delivery.channel==="sms"||!["failed","skipped"].includes(delivery.status)) return json({ok:false,message:"این ارسال قابل retry نیست."},{status:409});
    const now=new Date();
    await prisma.$transaction(async(tx)=>{
      await tx.notificationDelivery.update({where:{id},data:{status:"queued",nextAttemptAt:now,skipReason:null,lastError:null}});
      await tx.backgroundJob.upsert({
        where:{dedupeKey:`notification:${delivery.eventId}`},
        create:{type:"notification.dispatch",dedupeKey:`notification:${delivery.eventId}`,payload:{eventId:delivery.eventId},priority:50,runAt:now,maxAttempts:5},
        update:{status:"queued",runAt:now,finishedAt:null,lockedAt:null,lockedBy:null,lastError:null},
      });
    });
    await writeAdminAudit(audit,{actionType:"notification_delivery_retry",targetEntity:"notificationDelivery",targetId:id,before:{status:delivery.status},after:{status:"queued"}});
    return json({ok:true,message:"ارسال برای تلاش مجدد در صف قرار گرفت."});
  }

  if(action==="cancel_delivery"){
    const id=typeof body.id==="string"?body.id:"";
    const delivery=await prisma.notificationDelivery.findUnique({where:{id}});
    if(!delivery||!["queued","retrying"].includes(delivery.status)) return json({ok:false,message:"این ارسال قابل لغو نیست."},{status:409});
    await prisma.notificationDelivery.update({where:{id},data:{status:"skipped",skipReason:"admin_canceled",lastError:null}});
    await writeAdminAudit(audit,{actionType:"notification_delivery_cancel",targetEntity:"notificationDelivery",targetId:id,before:{status:delivery.status},after:{status:"skipped",skipReason:"admin_canceled"}});
    return json({ok:true,message:"ارسالِ هنوز dispatch نشده لغو شد."});
  }

  return json({ok:false,message:"عملیات معتبر نیست."},{status:400});
}
