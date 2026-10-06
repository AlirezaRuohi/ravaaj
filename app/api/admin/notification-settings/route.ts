import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  NOTIFICATION_EVENT_CATALOG,
  type NotificationCategory,
  type NotificationChannel,
} from "@/lib/notifications/catalog";
import {
  defaultNotificationSettings,
  getNotificationPreference,
  mergeNotificationPreferenceSettings,
  upsertNotificationPreference,
  type NotificationOverride,
  type NotificationPreferenceSettings,
} from "@/lib/notifications/preferences";

export const dynamic = "force-dynamic";

const CHANNELS = new Set<NotificationChannel>(["in_app", "email", "push"]);
const OVERRIDES = new Set<NotificationOverride>(["on", "off", "inherit"]);
const CATEGORIES = new Set<NotificationCategory>(Object.values(NOTIFICATION_EVENT_CATALOG).map((row) => row.category));
const EVENTS = new Set(Object.keys(NOTIFICATION_EVENT_CATALOG));

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function json(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store");
  return NextResponse.json(data, { ...init, headers });
}
function validClock(value: unknown) {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}
function validTimeZone(value: unknown) {
  if (typeof value !== "string" || value.length > 80) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date()); return true; } catch { return false; }
}
function parsePatch(value: unknown): Partial<NotificationPreferenceSettings> {
  const root=object(value);
  const patch: Partial<NotificationPreferenceSettings>={};
  if(root.channels!==undefined){
    const out: Partial<Record<NotificationChannel,boolean>>={};
    for(const [key,val] of Object.entries(object(root.channels))){
      if(!CHANNELS.has(key as NotificationChannel)||typeof val!=="boolean") throw new Error("INVALID");
      out[key as NotificationChannel]=val;
    }
    patch.channels=out as NotificationPreferenceSettings["channels"];
  }
  if(root.categories!==undefined){
    const out: NotificationPreferenceSettings["categories"]={};
    for(const [category,value] of Object.entries(object(root.categories))){
      if(!CATEGORIES.has(category as NotificationCategory)) throw new Error("INVALID");
      const per: Partial<Record<NotificationChannel,NotificationOverride>>={};
      for(const [channel,override] of Object.entries(object(value))){
        if(!CHANNELS.has(channel as NotificationChannel)||!OVERRIDES.has(override as NotificationOverride)) throw new Error("INVALID");
        per[channel as NotificationChannel]=override as NotificationOverride;
      }
      out[category as NotificationCategory]=per;
    }
    patch.categories=out;
  }
  if(root.events!==undefined){
    const out: NotificationPreferenceSettings["events"]={};
    for(const [eventType,value] of Object.entries(object(root.events))){
      if(!EVENTS.has(eventType)) throw new Error("INVALID");
      const per: Partial<Record<NotificationChannel,NotificationOverride>>={};
      for(const [channel,override] of Object.entries(object(value))){
        if(!CHANNELS.has(channel as NotificationChannel)||!OVERRIDES.has(override as NotificationOverride)) throw new Error("INVALID");
        per[channel as NotificationChannel]=override as NotificationOverride;
      }
      out[eventType]=per;
    }
    patch.events=out;
  }
  if(root.quietHours!==undefined){
    const quiet=object(root.quietHours);
    if(!validClock(quiet.start)||!validClock(quiet.end)||!validTimeZone(quiet.timezone)) throw new Error("INVALID");
    patch.quietHours={
      enabled: quiet.enabled===true,
      start: quiet.start as string,
      end: quiet.end as string,
      timezone: quiet.timezone as string,
      channels:{email:object(quiet.channels).email!==false,push:object(quiet.channels).push!==false},
    };
  }
  if(root.pushDetailMode!==undefined){
    if(root.pushDetailMode!=="private"&&root.pushDetailMode!=="title") throw new Error("INVALID");
    patch.pushDetailMode=root.pushDetailMode;
  }
  return patch;
}
function catalog(){
  const rows=new Map<string,{
    key:string;
    events:Array<{
      type:string;
      label:string;
      defaultChannels:{in_app:boolean;email:boolean;push:boolean};
    }>;
  }>();
  for(const [type,def] of Object.entries(NOTIFICATION_EVENT_CATALOG)){
    if(!Object.values(def.defaultChannels.ADMIN).some(Boolean)) continue;
    const row=rows.get(def.category)??{key:def.category,events:[]};
    row.events.push({
      type,
      label:def.label,
      defaultChannels:{
        in_app:def.defaultChannels.ADMIN.in_app,
        email:def.defaultChannels.ADMIN.email,
        push:def.defaultChannels.ADMIN.push,
      },
    });
    rows.set(def.category,row);
  }
  return [...rows.values()];
}
export async function GET(){
  const session=await getAdminSession();
  if(!session) return json({loggedIn:false},{status:401});
  const [preference,devices]=await Promise.all([
    getNotificationPreference(prisma,"ADMIN",session.adminId),
    prisma.pushSubscription.count({where:{adminId:session.adminId,status:"active"}}),
  ]);
  return json({
    loggedIn:true,
    settings:preference.settings,
    etag:preference.row?.etag??0,
    catalog:catalog(),
    capabilities:{
      verifiedEmail:true,
      email:session.email,
      activePushDevices:devices,
      pushServerConfigured:Boolean(process.env.WEB_PUSH_VAPID_PUBLIC_KEY&&process.env.WEB_PUSH_VAPID_PRIVATE_KEY&&process.env.WEB_PUSH_VAPID_SUBJECT),
      smsAvailable:false,
    },
  });
}
export async function POST(request:Request){
  const session=await getAdminSession();
  if(!session) return json({ok:false,message:"ابتدا وارد پنل مدیریت شو."},{status:401});
  const limited=await consumeRateLimit({namespace:"admin-notification-settings",identifier:session.adminId,limit:40,windowSeconds:600});
  if(!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body=object(await request.json().catch(()=>({})));
  let patch:Partial<NotificationPreferenceSettings>;
  try{patch=parsePatch(body.patch);}catch{return json({ok:false,message:"تنظیم اعلان معتبر نیست."},{status:400});}
  const current=await getNotificationPreference(prisma,"ADMIN",session.adminId);
  const expectedEtag=Number.isInteger(body.etag)?Number(body.etag):undefined;
  try{
    const result=await upsertNotificationPreference({
      db:prisma,
      recipientType:"ADMIN",
      recipientId:session.adminId,
      patch,
      expectedEtag,
      fallbackSettings:current.row?current.settings:defaultNotificationSettings("ADMIN"),
    });
    return json({ok:true,settings:result.settings,etag:result.row.etag,message:"اعلان‌های شخصی شما ذخیره شد."});
  }catch(error){
    if((error as Error&{code?:string})?.code==="PREFERENCE_CONFLICT"){
      const latest=await getNotificationPreference(prisma,"ADMIN",session.adminId);
      return json({ok:false,code:"PREFERENCE_CONFLICT",settings:latest.settings,etag:latest.row?.etag??0,message:"تنظیمات از جای دیگری تغییر کرده؛ نسخه تازه بارگذاری شد."},{status:409});
    }
    throw error;
  }
}
