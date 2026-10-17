import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import PlusStoreClient from "@/app/pricing/PlusStoreClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "رواج پلاس | رواج", robots: { index: false, follow: false } };

export default async function PlusHub({ searchParams }: { searchParams: Promise<{ workspaceId?: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/plus");
  const spaces = await listUserWorkspaces(userId);
  const params = await searchParams;
  const selected = spaces.find(row => row.id === params.workspaceId) ?? spaces[0];
  if (!selected) return <div dir="rtl" className="mx-auto max-w-3xl p-6">
    <h1 className="text-2xl font-black">رواج پلاس</h1><p className="mt-3 text-sm text-slate-700">برای ادامه ابتدا فضای کاری حسابت را تکمیل کن.</p>
  </div>;
  const now = new Date();
  const [states,plans,addons,subscriptions] = await Promise.allSettled([
    readPlusPublicAddonStates(),
    prisma.plusV2Price.findMany({where:{active:true,approvedAt:{not:null},currency:"IRT"},
      select:{planKey:true,termMonths:true,amount:true}}),
    prisma.plusV2AddonPrice.findMany({where:{active:true,approvedAt:{not:null},currency:"IRT",termMonths:1,units:1},
      select:{code:true,amount:true}}),
    prisma.plusV2Subscription.findMany({
      where:{status:{in:[SubscriptionStatus.active,SubscriptionStatus.trialing]},
        currentPeriodStart:{lte:now},currentPeriodEnd:{gt:now},
        OR:[{ownerUserId:userId},{workspaceId:selected.id}]},
      select:{ownerUserId:true,workspaceId:true,planKey:true,currentPeriodEnd:true},
    }),
  ]);
  const validSubscriptions = subscriptions.status==="fulfilled";
  const access = validSubscriptions ? subscriptions.value.filter(sub =>
    (sub.workspaceId===selected.id || (sub.ownerUserId===userId && sub.workspaceId===null))
    && ["discover","growth","peak"].includes(sub.planKey)) : [];
  const loaded = states.status==="fulfilled" && plans.status==="fulfilled" && addons.status==="fulfilled";
  return <div dir="rtl" className="mx-auto w-full min-w-0 max-w-[1440px] px-3 pb-12 sm:px-5">
    <header className="mt-4 rounded-[27px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-5 shadow-sm sm:p-8">
      <span className="text-xs font-black text-violet-700">اشتراک و خدمات من</span>
      <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">رواج پلاس</h1>
      <p className="mt-2 text-sm leading-7 text-slate-600">سه پلن، خدمات تکی و مسیرهای استفاده و پیگیری را اینجا ببین.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white bg-white/90 p-4">
          <p className="text-xs font-bold text-slate-500">فضای کاری: {selected.displayName}</p>
          <p className="mt-2 text-lg font-black text-violet-800">{!validSubscriptions?"وضعیت اشتراک در دسترس نیست":access.length?access.map(s=>s.planKey==="discover"?"کشف":s.planKey==="growth"?"رشد":"اوج").join(" + "):"اشتراک جدید فعالی ثبت نشده"}</p>
          <p className="mt-2 text-xs leading-6 text-slate-600">{access.length?"اعتبار نزدیک‌ترین دوره تا: "+new Date(Math.min(...access.map(s=>s.currentPeriodEnd.getTime()))).toLocaleDateString("fa-IR"):"حقوق اشتراک‌ها و هدایای قبلی بدون تبدیل خودکار به پلن اوج محفوظ می‌مانند."}</p>
        </div>
        <div className="rounded-2xl border border-white bg-white/90 p-4">
          <p className="text-xs font-bold text-slate-500">ابزارها و سابقه من</p>
          <nav className="mt-3 flex flex-wrap gap-2">
            <Link href={"/me/revenue/plus-v2?workspaceId="+encodeURIComponent(selected.id)} className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-black text-white hover:bg-violet-800">سهمیه‌ها و امکانات</Link>
            <Link href={"/me/services?workspaceId="+encodeURIComponent(selected.id)} className="rounded-xl border border-violet-200 px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-50">درخواست‌های خدمات</Link>
            <Link href="/me/revenue/plus-v2/subscriptions" className="rounded-xl border border-violet-200 px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-50">اشتراک‌های جدید</Link>
            <Link href="/me/revenue" className="rounded-xl border border-violet-200 px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-50">گزارش‌ها و پرداخت‌های پیشین</Link>
          </nav>
        </div>
      </div>
      {spaces.length>1&&<nav className="mt-4 flex flex-wrap gap-2" aria-label="انتخاب فضای کاری">{spaces.map(space=>
        <Link key={space.id} href={"/me/plus?workspaceId="+encodeURIComponent(space.id)} aria-current={selected.id===space.id?"page":undefined} className={"rounded-xl border px-3 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-violet-600 "+(space.id===selected.id?"border-violet-500 bg-violet-100 text-violet-800":"border-violet-100 bg-white text-slate-600 hover:bg-violet-50")}>{space.displayName}</Link>)}</nav>}
    </header>
    {!loaded&&<p role="alert" className="my-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800">دریافت همه اطلاعات کاتالوگ ممکن نشد؛ مبلغ تأییدنشده به‌عنوان قیمت قطعی نمایش داده نمی‌شود.</p>}
    <PlusStoreClient states={states.status==="fulfilled"?states.value:{}} prices={plans.status==="fulfilled"?plans.value:[]} addonPrices={addons.status==="fulfilled"?addons.value:[]}/>
  </div>;
}
