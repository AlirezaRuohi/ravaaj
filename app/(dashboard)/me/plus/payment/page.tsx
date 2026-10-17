import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import PaymentMethodV71Client from "./PaymentMethodV71Client";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "روش‌های پرداخت رواج پلاس | رواج",
  robots: { index: false, follow: false } };
export default async function PaymentV71Page({searchParams}:{
 searchParams:Promise<{workspaceId?:string;planKey?:string;termMonths?:string}>}) {
 const userId=await getSessionUserId();
 if(!userId)redirect("/auth?next=/me/plus/payment");
 const query=await searchParams;
 return <PaymentMethodV71Client workspaceId={query.workspaceId} initialPlanKey={query.planKey} initialTermMonths={query.termMonths}/>;
}
