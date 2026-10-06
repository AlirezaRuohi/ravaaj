import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { notificationOperationalReadiness } from "@/lib/notifications/readiness";
export const dynamic="force-dynamic";
export async function GET(){
  const session=await getAdminSession();
  if(!session||( !isSuperAdmin(session)&&!hasPermission(session,"settings.manage") )){
    return NextResponse.json({ok:false,message:"دسترسی مدیریت اعلان‌ها را نداری."},{status:403});
  }
  return NextResponse.json({ok:true,readiness:await notificationOperationalReadiness()},{headers:{"Cache-Control":"private, no-store"}});
}
