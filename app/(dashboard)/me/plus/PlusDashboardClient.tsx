"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUpLeft, BriefcaseBusiness, Check, ChevronDown, CircleHelp, ClipboardList, Clock3, CreditCard, Crown, Layers3, Search, ShieldCheck, Sparkles, UsersRound, X } from "lucide-react";
import { RawagSelect } from "@/components/forms/RawagSelect";
import { PLUS_ADDONS, PLUS_ADDON_CATEGORIES, type AddonCategory } from "@/lib/revenue/plus-v2-addons";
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
  const includedServices = access === null ? null : PLUS_ADDONS.filter(service => includedService(service.id, access)).length;
  const activeKeys = new Set(subscriptions.map(p => p.planKey));
  const statusLabel = !access ? "اطلاعات دسترسی در دسترس نیست"
    : subscriptions.length ? subscriptions.map(p => PLUS_V2_PLANS[p.planKey as PlusV2PlanKey]?.name ?? p.planKey).join(" + ")
      : "سطح رایگان";
  const addWorkspace = (url: string) => url.includes("?") ? url + "&workspaceId=" + encodeURIComponent(workspaceId) : url + "?workspaceId=" + encodeURIComponent(workspaceId);

  return <main dir="rtl" className="mx-auto w-full min-w-0 max-w-[1120px] space-y-6 overflow-x-clip px-3 pb-14 pt-3 text-slate-900 sm:px-5 sm:pt-6">
    <header className="relative isolate min-w-0 overflow-hidden rounded-[26px] border border-violet-100 bg-[linear-gradient(115deg,#ffffff_10%,#faf8ff_62%,#f3edff_100%)] p-4 shadow-[0_12px_40px_rgba(73,36,137,0.045)] sm:p-6 lg:p-7">
      <div className="pointer-events-none absolute -left-14 -top-16 -z-10 size-52 rounded-full bg-violet-100/60 blur-3xl"/>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-stretch">
        <div className="flex min-w-0 flex-col justify-center">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-violet-200/80 bg-white/80 px-3 py-1.5 text-[11px] font-black text-violet-700">
            <Sparkles size={15} aria-hidden="true"/> مدیریت اشتراک و خدمات
          </p>
          <h1 className="mt-3 text-[24px] font-black leading-[1.6] tracking-tight text-slate-950 sm:text-[29px]">
            رواج پلاس <span className="text-violet-700">برای حساب تو</span>
          </h1>
          <p className="mt-1.5 max-w-[420px] text-xs leading-7 text-slate-600 sm:text-[13px]">
            اشتراک، امکانات فعال و خدمات موردنیازت را همین‌جا ببین و مدیریت کن.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-lg border border-violet-100 bg-white/85 px-2.5 py-1.5 text-violet-700">{fa(planKeys.length)} پلن عضویت</span>
            <span className="rounded-lg border border-violet-100 bg-white/85 px-2.5 py-1.5 text-violet-700">{fa(PLUS_ADDONS.length)} خدمت تعریف‌شده</span>
            <span className="rounded-lg border border-violet-100 bg-white/85 px-2.5 py-1.5 text-slate-600">{includedServices === null ? "امکانات پلن: نامشخص" : fa(includedServices) + " امکان در پلن شما"}</span>
          </div>
          <a href="#plus-plans" className="mt-4 inline-flex min-h-10 w-fit cursor-pointer items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white shadow-[0_7px_18px_rgba(109,40,217,0.15)] transition hover:-translate-y-0.5 hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 motion-reduce:transform-none">
            مقایسه پلن‌ها <ArrowLeft size={16} aria-hidden="true"/>
          </a>
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <section className="flex min-w-0 flex-col rounded-[20px] border border-violet-100/80 bg-white/95 p-4 shadow-[0_5px_20px_rgba(60,31,115,0.04)] sm:p-5" aria-label="وضعیت اشتراک">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-slate-600">اشتراک فعلی</p>
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-violet-100/80 text-violet-700"><Crown size={19} aria-hidden="true"/></span>
            </div>
            <p className="mt-3 break-words text-xl font-black leading-8 text-violet-800">{statusLabel}</p>
            {subscriptions.length > 0
              ? <p className="mt-1 text-[11px] leading-6 text-slate-500">اعتبار تا {new Date(Math.min(...subscriptions.map(p => new Date(p.expiresAt).getTime()))).toLocaleDateString("fa-IR")}</p>
              : <p className="mt-1 text-[11px] leading-6 text-slate-500">امکانات پایه حساب در دسترس توست.</p>}
            {!access && <p role="status" className="mt-2 text-[11px] leading-5 text-amber-700">اطلاعات دقیق دسترسی هنوز بارگذاری نشده است.</p>}
            <Link href="/me/revenue/plus-v2/subscriptions" className="mt-auto inline-flex min-h-10 items-center justify-between gap-2 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 pt-2 text-xs font-black text-violet-700 transition hover:border-violet-300 hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-violet-500 sm:mt-5">
              مدیریت اشتراک <ArrowUpLeft size={16} aria-hidden="true"/>
            </Link>
          </section>
          <section className="flex min-w-0 flex-col rounded-[20px] border border-violet-100/80 bg-white/95 p-4 shadow-[0_5px_20px_rgba(60,31,115,0.04)] sm:p-5" aria-label="فضای کاری">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-slate-600">فضای کاری</p>
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><BriefcaseBusiness size={19} aria-hidden="true"/></span>
            </div>
            <p className="mt-3 truncate text-lg font-black leading-8 text-slate-900" title={workspaceName}>{workspaceName}</p>
            <p className="mt-1 text-[11px] leading-6 text-slate-500">پلن فضای کاری: {access ? PLUS_V2_PLANS[access.workspacePlanKey as PlusV2PlanKey]?.name ?? "رایگان" : "نامشخص"}</p>
            {workspaces.length > 1 ? <div className="mt-auto pt-3 sm:pt-4">
              <RawagSelect label="تغییر فضای کاری" value={workspaceId}
                options={workspaces.map(w => ({ value: w.id, label: w.name }))}
                onChange={id => { window.location.assign("/me/plus?workspaceId=" + encodeURIComponent(id)); }}/>
            </div> : <p className="mt-auto pt-4 text-[11px] leading-6 text-violet-700">اطلاعات بر اساس فضای کاری فعلی نمایش داده می‌شود.</p>}
          </section>
        </div>
      </div>
      <nav aria-label="دسترسی سریع رواج پلاس" className="mt-4 grid min-w-0 gap-2 border-t border-violet-100 pt-4 sm:grid-cols-3">
        <Link href="/me/revenue/plus-v2/subscriptions" className="group flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border border-violet-100 bg-white/85 px-3 py-2 text-xs font-black text-slate-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-white hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transform-none">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-700"><Layers3 size={17} aria-hidden="true"/></span>
          <span className="min-w-0 flex-1">اشتراک‌های من</span><ArrowUpLeft size={15} className="shrink-0 text-violet-600" aria-hidden="true"/>
        </Link>
        <Link href={addWorkspace("/me/revenue/plus-v2")} className="group flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border border-violet-100 bg-white/85 px-3 py-2 text-xs font-black text-slate-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-white hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transform-none">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-700"><ShieldCheck size={17} aria-hidden="true"/></span>
          <span className="min-w-0 flex-1">سهمیه‌ها و امکانات</span><ArrowUpLeft size={15} className="shrink-0 text-violet-600" aria-hidden="true"/>
        </Link>
        <Link href={addWorkspace("/me/services")} className="group flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border border-violet-100 bg-white/85 px-3 py-2 text-xs font-black text-slate-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-white hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transform-none">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-700"><ClipboardList size={17} aria-hidden="true"/></span>
          <span className="min-w-0 flex-1">پیگیری خدمات</span><ArrowUpLeft size={15} className="shrink-0 text-violet-600" aria-hidden="true"/>
        </Link>
      </nav>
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
      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
