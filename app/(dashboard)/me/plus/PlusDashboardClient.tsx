"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpLeft, Check, ChevronDown, CircleHelp, Clock3, CreditCard, Search, ShieldCheck, Sparkles, UsersRound, X } from "lucide-react";
import { RawagSelect } from "@/components/forms/RawagSelect";
import { PLUS_ADDONS, PLUS_ADDON_CATEGORIES, PLUS_STORE_IMAGE_BASE, type AddonCategory } from "@/lib/revenue/plus-v2-addons";
import { PLUS_V2_PLANS, type PlusV2AccountBenefits, type PlusV2WorkspaceBenefits, type PlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";
import type { PlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";

type PlanPrice = { planKey: string; termMonths: number; amount: number };
type AddonPrice = { code: string; termMonths: number; units: number; amount: number };
type Period = { planKey: string; scope: "personal" | "workspace"; expiresAt: string };
type Access = { account: PlusV2AccountBenefits; workspace: PlusV2WorkspaceBenefits; workspacePlanKey: string; personalPlanKeys: string[] };
type Props = {
  workspaces: { id: string; name: string }[];
  workspaceId: string;
  workspaceName: string;
  periods: Period[];
  access: Access | null;
  planPrices: PlanPrice[];
  addonPrices: AddonPrice[];
  addonStates: PlusPublicAddonStates | null;
  pricesAvailable: boolean;
};

type DetailPlanKey = "free" | "discover" | "growth" | "peak";
const planKeys: readonly DetailPlanKey[] = ["free", "discover", "growth", "peak"];
const periods = [{ value: "1", label: "۱ ماهه" }, { value: "3", label: "۳ ماهه" }, { value: "6", label: "۶ ماهه" }, { value: "12", label: "۱۲ ماهه" }];
const planHighlights: Record<DetailPlanKey, readonly string[]> = {
  free: ["امکانات عمومی و ثبت محصول", "۱ عضو در هر فضای کاری", "۳۰ مگابایت رسانه برای هر محتوا", "۵۰۰ مگابایت فضای رسانه"],
  discover: ["گفت‌وگوی پیش از لانچ در محصولات واجد شرایط", "پیشنهادهای اختصاصی همکاران", "۱ راهنمای انتخاب محصول در ماه", "اعلان‌های شخصی و پشتیبانی اولویت‌دار", "۱ عضو در فضای کاری"],
  growth: ["۳ عضو و ۱ گیگابایت فضای رسانه", "۴ واکنش و فرم بازخورد برای هر محتوا", "گزارش پیشرفته و مدیریت گفت‌وگوها", "۱ بوست ۷ روزه، ۱ پست لینکدین و ۱ مقاله در هر دوره", "۲ کمپین در ماه تا ۵۰۰ مخاطب", "۱ جلسه مشاوره ۲۰ دقیقه‌ای در هر دوره"],
  peak: ["مزایای شخصی کشف و ابزارهای رشد", "۵ عضو و ۲ گیگابایت فضای رسانه", "۳ بوست ۷ روزه و ۲ پست لینکدین در هر دوره", "۶ کمپین در ماه تا ۲۰۰۰ مخاطب", "جلسه ۴۵ دقیقه‌ای و گزارش هفتگی", "حذف تبلیغات برای حساب واجد شرایط"],
};
const categoryStyles: Record<AddonCategory, string> = {
  discover: "bg-sky-50 text-sky-700", visibility: "bg-violet-50 text-violet-700",
  workspace: "bg-emerald-50 text-emerald-700", content: "bg-pink-50 text-pink-700",
  help: "bg-amber-50 text-amber-700",
};
const directRoutes: Record<string, string> = {
  "prelaunch-chat": "/products", "partner-offers": "/me/revenue/plus-v2/discover",
  "product-selection-guide": "/me/revenue/plus-v2/discover",
  "priority-support": "/me?view=support",
  "content-boost": "/me/revenue/plus-v2/growth",
  "linkedin-introduction": "/me/revenue/plus-v2/growth",
  "article-with-link": "/me/revenue/plus-v2/growth",
  "followers-campaign": "/me/revenue/plus-v2/growth",
  "launch-growth-review-session": "/me/revenue/plus-v2/growth",
  "feedback-forms-reactions": "/me/revenue/plus-v2",
  "advanced-analytics-report": "/me/revenue/plus-v2",
  "advanced-conversation-management": "/me/revenue/plus-v2",
};
const fa = (value: number) => value.toLocaleString("fa-IR");
const money = (value: number) => fa(value) + " تومان";
const normalize = (value: string) => value.toLocaleLowerCase("fa-IR").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").trim();
function includedService(id: string, access: Access | null): boolean {
  if (!access) return false;
  const a = access.account, w = access.workspace;
  switch (id) {
    case "ad-free": return a.adFree;
    case "prelaunch-chat": return a.earlyPrivateMessages;
    case "partner-offers": return a.partnerOffers;
    case "product-selection-guide": return a.productSelectionRequestsPerMonth > 0;
    case "personal-alerts": return a.personalNotifications;
    case "priority-support": return a.prioritySupport;
    case "content-boost": return w.sevenDayBoostsPerMonth > 0;
    case "feedback-forms-reactions": return w.customReactionsPerContent > 0;
    case "advanced-conversation-management": return w.advancedConversationManagement;
    case "advanced-analytics-report": return w.advancedAnalyticsAndExport;
    case "special-badges-themes": return w.premiumProfileDesigns;
    case "linkedin-introduction": return w.linkedinPostsPerMonth > 0;
    case "article-with-link": return w.articlesPerPeriod > 0;
    case "followers-campaign": return w.followerCampaignsPerMonth > 0;
    case "launch-growth-review-session": return w.consultationMinutesPerMonth > 0;
    default: return false;
  }
}

export default function PlusDashboardClient({
  workspaces, workspaceId, workspaceName, periods: subscriptions, access, planPrices, addonPrices, addonStates, pricesAvailable,
}: Props) {
  const [months, setMonths] = useState("1");
  const [category, setCategory] = useState<AddonCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [expandedService, setExpandedService] = useState<string | null>(null);
  const [expandedPlan, setExpandedPlan] = useState<DetailPlanKey | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const services = useMemo(() => PLUS_ADDONS.filter(item => {
    if (addonStates?.[item.id]?.visible === false) return false;
    if (category !== "all" && item.category !== category) return false;
    const match = normalize(search);
    return !match || normalize(item.title + " " + item.description + " " + item.details).includes(match);
  }), [addonStates, category, search]);
  const canSeeServiceStatus = addonStates !== null;
  const activeKeys = new Set(subscriptions.map(p => p.planKey));
  const statusLabel = !access ? "اطلاعات دسترسی در دسترس نیست"
    : subscriptions.length ? subscriptions.map(p => PLUS_V2_PLANS[p.planKey as PlusV2PlanKey]?.name ?? p.planKey).join(" + ")
      : "سطح رایگان";
  const addWorkspace = (url: string) => url.includes("?") ? url + "&workspaceId=" + encodeURIComponent(workspaceId) : url + "?workspaceId=" + encodeURIComponent(workspaceId);

  return <main dir="rtl" className="mx-auto w-full min-w-0 max-w-[1320px] space-y-7 overflow-x-clip px-3 pb-16 pt-4 text-slate-900 sm:px-5 sm:pt-6">
    <header className="relative isolate overflow-hidden rounded-[28px] border border-violet-100 bg-gradient-to-l from-violet-100/80 via-white to-pink-50/40 p-5 shadow-[0_20px_60px_rgba(88,28,135,0.06)] sm:p-8">
      <div className="pointer-events-none absolute -left-12 -top-20 -z-10 size-56 rounded-full bg-fuchsia-100/70 blur-3xl"/>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 text-xs font-black text-violet-700"><Sparkles size={17}/> مدیریت اشتراک و خدمات</p>
          <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">رواج پلاس، مخصوص حساب تو</h1>
          <p className="mt-3 text-sm leading-8 text-slate-600">چهار سطح عضویت، خدمات مستقل، امکانات فعال و مسیر دریافت هر خدمت در یک صفحه؛ بدون جست‌وجو در چند بخش قدیمی.</p>
        </div>
        {workspaces.length > 1 && <div className="w-full max-w-64">
          <RawagSelect label="فضای کاری" value={workspaceId} options={workspaces.map(w => ({ value: w.id, label: w.name }))}
            onChange={id => { window.location.assign("/me/plus?workspaceId=" + encodeURIComponent(id)); }}/>
        </div>}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">اشتراک فعال</p>
          <p className="mt-2 text-lg font-black text-violet-800">{statusLabel}</p>
          {subscriptions.length > 0 && <p className="mt-2 text-xs leading-6 text-slate-500">اعتبار تا {new Date(Math.min(...subscriptions.map(p => new Date(p.expiresAt).getTime()))).toLocaleDateString("fa-IR")}</p>}
          {!access && <p className="mt-2 text-xs text-amber-700">برای نمایش سهمیه واقعی باید اطلاعات اشتراک بازیابی شود.</p>}
        </div>
        <div className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-sm">
          <p className="text-xs font-bold text-slate-500">فضای کاری انتخاب‌شده</p>
          <p className="mt-2 truncate text-lg font-black">{workspaceName}</p>
          <p className="mt-2 text-xs text-slate-500">پلن فضای کاری: {access ? PLUS_V2_PLANS[access.workspacePlanKey as PlusV2PlanKey]?.name ?? "رایگان" : "نامشخص"}</p>
        </div>
        <div className="rounded-2xl border border-white/70 bg-white/90 p-4 shadow-sm sm:col-span-2 lg:col-span-1">
          <p className="text-xs font-bold text-slate-500">دسترسی و وضعیت سفارش</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={addWorkspace("/me/revenue/plus-v2")} className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-violet-800">سهمیه‌های من</Link>
            <Link href={addWorkspace("/me/services")} className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-bold text-violet-700 transition hover:bg-violet-50">پیگیری خدمات</Link>
            <Link href="/me/revenue/plus-v2/subscriptions" className="rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs font-bold text-violet-700 transition hover:bg-violet-50">اشتراک‌ها</Link>
          </div>
        </div>
      </div>
    </header>

    <section id="plus-plans" aria-labelledby="plus-plans-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black text-violet-700">پلن‌های عضویت</p>
          <h2 id="plus-plans-title" className="mt-1 text-xl font-black sm:text-2xl">همه پلن‌های رواج پلاس</h2>
          <p className="mt-2 text-xs leading-7 text-slate-600">قیمت قطعی تنها از دوره‌های تأییدشده در دیتابیس خوانده می‌شود. مزایای اشتراک به نوع حساب و فضای کاری بستگی دارد.</p>
        </div>
        <div className="w-40"><RawagSelect label="دوره اشتراک" value={months} options={periods} onChange={setMonths}/></div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {planKeys.map(key => {
          const plan = PLUS_V2_PLANS[key];
          const price = planPrices.find(p => p.planKey === key && p.termMonths === Number(months));
          const current = key !== "free" ? activeKeys.has(key) : Boolean(access && !subscriptions.length);
          return <article key={key} className={"flex min-w-0 flex-col rounded-[25px] border bg-white p-5 shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:shadow-lg motion-reduce:transform-none "+(current?"border-violet-400 ring-2 ring-violet-100":"border-violet-100")}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-violet-700">{plan.audience}</span>
              {current && <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-black text-violet-800">در حساب تو</span>}
            </div>
            <h3 className="mt-3 text-2xl font-black">{plan.name}</h3>
            <p className="mt-2 min-h-14 text-xs leading-7 text-slate-600">{plan.description}</p>
            <div className="mt-4 border-y border-slate-100 py-4">
              <span className="block text-[11px] font-bold text-slate-500">{key === "free" ? "برای همیشه" : "قیمت دوره انتخابی"}</span>
              <strong className="mt-1 block text-lg font-black text-slate-900">{key === "free" ? "رایگان" : price ? money(price.amount) : "قیمت هنوز تأیید نشده"}</strong>
            </div>
            <div className="mt-4 flex-1 space-y-2">
              {planHighlights[key].map(feature => <p key={feature} className="flex items-start gap-2 text-xs font-semibold leading-6 text-slate-700">
                <Check size={15} className="mt-1 shrink-0 text-violet-600" aria-hidden="true"/><span>{feature}</span></p>)}
            </div>
            <button type="button" aria-expanded={expandedPlan === key} onClick={() => setExpandedPlan(expandedPlan === key ? null : key)}
              className="mt-5 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 text-xs font-black text-violet-700 transition hover:border-violet-400 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600">
              {expandedPlan===key?"بستن مشخصات":"مشخصات کامل پلن"}<ChevronDown size={15} className={"transition-transform "+(expandedPlan===key?"rotate-180":"")}/>
            </button>
            {expandedPlan === key && <div className="mt-3 rounded-xl bg-violet-50 p-3 text-xs leading-7 text-violet-900">
              <p>اعضای فضای کاری: {fa(plan.memberLimit)} نفر</p>
              <p>فضای رسانه: {fa(plan.workspaceStorageMiB)} مگابایت</p>
              <p>حجم هر محتوا: {fa(plan.mediaMiBPerContent)} مگابایت</p>
              <p>بوست ۷ روزه: {fa(plan.workspace.sevenDayBoostsPerMonth)} در هر خرید اشتراک</p>
              <p>کمپین دنبال‌کنندگان: {fa(plan.workspace.followerCampaignsPerMonth)} در ماه</p>
              <p>سهمیه جلسه: {fa(plan.workspace.consultationMinutesPerMonth)} دقیقه</p>
              <p>راهنمای انتخاب محصول: {fa(plan.account.productSelectionRequestsPerMonth)} در ماه</p>
            </div>}
            {key === "free" ? <Link href="/me?view=for-me" className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-slate-100 px-3 text-xs font-black text-slate-700 transition hover:bg-slate-200">ادامه با امکانات رایگان</Link>
              : <Link href="/me/revenue/plus-v2/payment" className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-400">
                <CreditCard size={16}/> {current?"مدیریت یا تمدید":"بررسی شرایط فعال‌سازی"}</Link>}
          </article>;
        })}
      </div>
      {!pricesAvailable && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-xs font-bold leading-7 text-amber-800">دریافت قیمت مصوب فعلاً ممکن نبود؛ از نمایش مبلغ حدسی جلوگیری شد.</p>}
    </section>

    <section id="plus-services" aria-labelledby="plus-services-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black text-violet-700">خدمات مستقل</p>
          <h2 id="plus-services-title" className="mt-1 text-xl font-black sm:text-2xl">تمام خدمات رواج پلاس</h2>
          <p className="mt-2 text-xs leading-7 text-slate-600">جزئیات، قیمت مصوب، سهمیه پلن و آمادگی اجرای هر خدمت جداگانه مشخص شده است.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs font-black text-violet-800">
          <UsersRound size={16}/> {fa(services.length)} خدمت در این فیلتر
        </div>
      </div>
      {!canSeeServiceStatus && <p role="alert" className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs font-bold text-amber-800">وضعیت فعال بودن خدمات از مدیریت دریافت نشده؛ تا بازیابی وضعیت، امکان اقدام نمایش داده نمی‌شود.</p>}
      <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2">
        <div className="ravaj-connection-scroll flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-2xl border border-violet-100 bg-white p-1">
          {PLUS_ADDON_CATEGORIES.map(cat => <button type="button" key={cat.id} aria-pressed={category===cat.id}
            onClick={()=>{setCategory(cat.id);setExpandedService(null);}} className={"min-h-10 shrink-0 cursor-pointer rounded-xl px-3 text-xs font-black transition focus-visible:outline-2 focus-visible:outline-violet-600 "+(category===cat.id?"bg-violet-700 text-white":"text-slate-600 hover:bg-violet-50")}>{cat.title}</button>)}
        </div>
        <button type="button" aria-label={searchOpen?"بستن جست‌وجوی خدمات":"بازکردن جست‌وجوی خدمات"} aria-expanded={searchOpen}
          onClick={()=>{if(searchOpen){setSearch("");setSearchOpen(false);}else{setSearchOpen(true);window.requestAnimationFrame(()=>searchRef.current?.focus());}}}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-violet-200 bg-violet-700 text-white transition hover:scale-105 hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-600 motion-reduce:transform-none">
          {searchOpen?<X size={18}/>:<Search size={18}/>}</button>
        <div className={"min-w-0 overflow-hidden transition-[width,opacity] duration-300 motion-reduce:transition-none "+(searchOpen?"w-52 max-w-full opacity-100":"w-0 opacity-0")}>
          <label htmlFor="plus-services-search" className="sr-only">جست‌وجوی خدمت</label>
          <input id="plus-services-search" ref={searchRef} tabIndex={searchOpen?0:-1} value={search} onChange={event=>setSearch(event.target.value)}
            placeholder="جست‌وجو بین خدمات" className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-xs outline-none focus:border-violet-500"/>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {services.map(service=>{
          const state = addonStates?.[service.id];
          const included = includedService(service.id, access);
          const isEnabled = Boolean(state?.enabled && addonStates);
          const ready = Boolean(state?.fulfillmentReady);
          const standalone = Boolean(state?.standaloneSaleEnabled);
          const offers = addonPrices.filter(p=>p.code===service.id);
          const cheapest=offers[0];
          const expanded=expandedService===service.id;
          const base = directRoutes[service.id] ?? "/me/services?service="+encodeURIComponent(service.id);
          const target = addWorkspace(base);
          return <article key={service.id} className="flex min-w-0 flex-col rounded-[23px] border border-violet-100 bg-white p-4 shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-violet-200 hover:shadow-md sm:p-5">
            <div className="flex items-start gap-3">
              <span className={"grid size-12 shrink-0 place-items-center rounded-[15px] "+categoryStyles[service.category]}><service.Icon size={23}/></span>
              <div className="min-w-0 flex-1"><h3 className="text-sm font-black">{service.title}</h3><p className="mt-1 text-xs leading-6 text-slate-500">{service.description}</p></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className={"rounded-lg px-2 py-1 text-[11px] font-black "+(included?"bg-emerald-50 text-emerald-800":"bg-slate-100 text-slate-600")}>{access===null?"سهمیه نامشخص":included?"جزو امکانات پلن":"خدمت مستقل / خارج از پلن"}</span>
              <span className={"rounded-lg px-2 py-1 text-[11px] font-bold "+(!isEnabled?"bg-rose-50 text-rose-700":ready?"bg-violet-50 text-violet-800":"bg-amber-50 text-amber-800")}>
                {!canSeeServiceStatus?"نامشخص":!isEnabled?"غیرفعال":ready?"آماده بررسی استفاده":"در دست اقدام"}</span>
            </div>
            <p className="mt-3 text-xs font-black leading-6 text-slate-700">
              {cheapest ? "بسته مصوب: "+money(cheapest.amount)+" / "+fa(cheapest.units)+" واحد" : "قیمت مستقل تأیید نشده"}
              {cheapest?.termMonths ? <span className="text-slate-500"> · {fa(cheapest.termMonths)} ماه</span>:null}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">نوع خدمت: {service.unit}</p>
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <button type="button" onClick={()=>setExpandedService(expanded?null:service.id)} aria-expanded={expanded}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-violet-200 px-3 text-xs font-black text-violet-700 transition hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600">
                {expanded?"بستن جزئیات":"توضیحات کامل"}<ChevronDown size={15} className={"transition-transform "+(expanded?"rotate-180":"")}/></button>
              {isEnabled ? <Link href={target} className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500">
                {ready?"ادامه استفاده":"ثبت بررسی"}<ArrowLeft size={15}/></Link>
                : <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-500">فعلاً غیرفعال</span>}
            </div>
            {expanded && <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/50 p-4 text-xs leading-7 text-slate-700">
              <p className="font-black text-violet-900">این خدمت شامل چیست؟</p>
              <p className="mt-1">{service.details}</p>
              <div className="mt-3 flex items-center gap-1 font-bold text-slate-600"><Clock3 size={15}/> {service.unit}</div>
              {offers.length>1&&<p className="mt-2">بسته‌های قیمت‌گذاری مصوب: {fa(offers.length)} گزینه. جزئیات بسته‌ها در صفحه سفارش قابل بررسی است.</p>}
              <p className="mt-2 font-bold text-amber-800">{standalone?"فروش مستقل در پنل مدیریت مجاز شده است؛ پرداخت فقط در صورت فعال بودن درگاه معتبر است.":"فروش مستقل فعلاً فعال نیست. ثبت بررسی به معنای خرید یا رزرو قطعی نیست."}</p>
              {!ready&&<p className="mt-1 text-slate-600">زمان و ظرفیت اجرا باید جداگانه توسط رواج تأیید شود.</p>}
            </div>}
          </article>;
        })}
      </div>
      {services.length===0&&<div className="mt-5 rounded-2xl border border-dashed border-violet-100 bg-white p-8 text-center">
        <CircleHelp size={28} className="mx-auto text-violet-500"/><p className="mt-3 text-sm font-black">خدمتی با این فیلتر پیدا نشد.</p>
        <button type="button" onClick={()=>{setCategory("all");setSearch("");}} className="mt-3 min-h-10 rounded-xl bg-violet-50 px-4 text-xs font-black text-violet-700">نمایش همه خدمات</button>
      </div>}
    </section>

    <section className="rounded-[25px] border border-violet-100 bg-white p-5 sm:p-7">
      <h2 className="text-lg font-black">سهمیه و سوابق اشتراک</h2>
      <p className="mt-2 text-xs leading-7 text-slate-600">اطلاعات اشتراک‌های قدیمی حذف نمی‌شود؛ این داشبورد نسخه جدید رواج پلاس را نشان می‌دهد و سوابق مالی قبلی مستقل باقی می‌مانند.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Link href={addWorkspace("/me/revenue/plus-v2")} className="flex min-h-20 items-center justify-between rounded-2xl border border-violet-100 p-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><span>مشاهده سهمیه واقعی</span><ArrowUpLeft size={18}/></Link>
        <Link href="/me/revenue/plus-v2/subscriptions" className="flex min-h-20 items-center justify-between rounded-2xl border border-violet-100 p-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><span>مدیریت دوره و لغو اشتراک</span><ArrowUpLeft size={18}/></Link>
        <Link href="/me/revenue" className="flex min-h-20 items-center justify-between rounded-2xl border border-violet-100 p-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><span>سوابق مالی و اشتراک‌های قدیمی</span><ShieldCheck size={18}/></Link>
      </div>
    </section>
  </main>;
}
