"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CircleHelp, CreditCard, Crown, Search, Sparkles, X } from "lucide-react";
import { RawagSelect } from "@/components/forms/RawagSelect";
import { PlusDetailsDialog } from "@/components/plus/PlusDetailsDialog";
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
  view?: "plans" | "services";
};

type DetailPlanKey = "free" | "discover" | "growth" | "peak";
const paidPlanKeys = ["discover", "growth", "peak"] as const;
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
  "prelaunch-chat": "/products", "partner-offers": "/me/plus/discover",
  "product-selection-guide": "/me/plus/discover", "priority-support": "/me?view=support",
  "content-boost": "/me/plus/growth", "linkedin-introduction": "/me/plus/growth",
  "article-with-link": "/me/plus/growth", "followers-campaign": "/me/plus/growth",
  "launch-growth-review-session": "/me/plus/growth",
  "feedback-forms-reactions": "/me/plus/usage", "advanced-analytics-report": "/me/plus/usage",
  "advanced-conversation-management": "/me/plus/usage",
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
  workspaces, workspaceId, workspaceName, periods: subscriptions, access, planPrices, addonPrices,
  addonStates, pricesAvailable, view = "plans",
}: Props) {
  const [months, setMonths] = useState("1");
  const [category, setCategory] = useState<AddonCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [detail, setDetail] = useState<{ type: "plan"; key: DetailPlanKey } | { type: "service"; id: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const services = useMemo(() => PLUS_ADDONS.filter(item => {
    if (addonStates?.[item.id]?.visible === false) return false;
    if (category !== "all" && item.category !== category) return false;
    const match = normalize(search);
    return !match || normalize(item.title + " " + item.description + " " + item.details).includes(match);
  }), [addonStates, category, search]);
  const activeKeys = new Set(subscriptions.map(p => p.planKey));
  const freeActive = Boolean(access && subscriptions.length === 0);
  const currentName = !access ? "وضعیت اشتراک نامشخص"
    : subscriptions.length ? subscriptions.map(p => PLUS_V2_PLANS[p.planKey as PlusV2PlanKey]?.name ?? p.planKey).join(" + ")
      : "رایگان";
  const addWorkspace = (url: string) => {
    const separator = url.includes("?") ? "&" : "?";
    return url + separator + "workspaceId=" + encodeURIComponent(workspaceId);
  };
  const modalPlan = detail?.type === "plan" ? PLUS_V2_PLANS[detail.key] : null;
  const modalService = detail?.type === "service" ? PLUS_ADDONS.find(s => s.id === detail.id) : null;
  const modalServiceState = modalService ? addonStates?.[modalService.id] : null;
  const serviceModalPrice = modalService ? addonPrices.filter(p => p.code === modalService.id).sort((a,b) => a.amount-b.amount)[0] : null;

  return (
    <main dir="rtl" className="w-full min-w-0 space-y-5 pb-12 text-slate-900">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-[24px] border border-violet-100 bg-white p-4 shadow-[0_10px_35px_rgba(76,29,149,0.045)] sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Sparkles size={21} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-[11px] font-black text-violet-700">رواج پلاس</p>
            <h1 className="text-xl font-black leading-8 text-slate-950 sm:text-2xl">{view === "plans" ? "پلن‌ها و اشتراک" : "خدمات تکی"}</h1>
            <p className="text-xs font-semibold leading-6 text-slate-500">{view === "plans" ? "وضعیت اشتراک و پلن‌های قابل انتخاب" : "انتخاب خدمت متناسب با نیاز، با قیمت و شرایط واقعی"}</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600">
          <span className="rounded-xl bg-violet-50 px-3 py-2">اشتراک: <strong className="text-violet-800">{currentName}</strong></span>
          {workspaces.length > 1 ? (
            <div className="w-44 max-w-full">
              <RawagSelect label="فضای کاری" value={workspaceId}
                options={workspaces.map(w => ({ value: w.id, label: w.name }))}
                onChange={id => window.location.assign(addWorkspace(view === "services" ? "/me/plus?view=services" : "/me/plus").replace("workspaceId=" + encodeURIComponent(workspaceId), "workspaceId=" + encodeURIComponent(id)))} />
            </div>
          ) : <span className="max-w-48 truncate rounded-xl bg-slate-50 px-3 py-2" title={workspaceName}>{workspaceName}</span>}
        </div>
      </header>

      {view === "plans" ? (
        <section aria-labelledby="plus-plans-title" className="min-w-0 space-y-4">
          {freeActive ? (
            <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-[20px] border border-violet-100 bg-white px-4 py-3 shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md motion-reduce:transform-none">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><Crown size={18} /></span>
              <div className="min-w-0 flex-1">
                <strong className="text-sm font-black">پلن رایگان</strong>
                <p className="text-[11px] leading-5 text-slate-500">امکانات پایه برای شروع در رواج</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">فعال</span>
              <button type="button" onClick={() => setDetail({ type: "plan", key: "free" })}
                className="min-h-9 cursor-pointer rounded-xl border border-violet-200 px-3 text-[11px] font-black text-violet-700 transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">
                جزئیات
              </button>
            </div>
          ) : subscriptions.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-violet-100 bg-violet-50/55 px-4 py-3 text-xs font-bold">
              <span>اشتراک فعال: <strong className="text-violet-800">{currentName}</strong></span>
              <span className="text-slate-600">معتبر تا {new Date(Math.min(...subscriptions.map(p => new Date(p.expiresAt).getTime()))).toLocaleDateString("fa-IR")}</span>
              <Link href={addWorkspace("/me/plus/subscriptions")} className="cursor-pointer text-violet-700 underline-offset-4 transition-colors hover:text-violet-900 hover:underline focus-visible:outline-2 focus-visible:outline-violet-600">سابقه و مدیریت</Link>
            </div>
          ) : (
            <p role="status" className="rounded-2xl border border-amber-100 bg-amber-50 p-3 text-xs font-bold text-amber-900">وضعیت اشتراک قابل تأیید نیست؛ اطلاعات خرید تا بازیابی وضعیت تغییر نمی‌کنند.</p>
          )}

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="plus-plans-title" className="text-lg font-black sm:text-xl">مقایسه پلن‌های کشف، رشد و اوج</h2>
              <p className="mt-1 text-xs leading-6 text-slate-500">مبلغ‌ها فقط از قیمت‌های تأییدشده حساب می‌شوند؛ حقوق اشتراک موجود محفوظ است.</p>
            </div>
            <div className="w-40 max-w-full"><RawagSelect label="دوره اشتراک" value={months} options={periods} onChange={setMonths} /></div>
          </div>

          <div className="grid min-w-0 gap-4 md:grid-cols-3">
            {paidPlanKeys.map(key => {
              const plan = PLUS_V2_PLANS[key];
              const price = planPrices.find(p => p.planKey === key && p.termMonths === Number(months));
              const isCurrent = activeKeys.has(key);
              return (
                <article key={key} className={"flex min-w-0 flex-col rounded-[24px] border bg-white p-4 shadow-sm transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(76,29,149,0.12)] motion-reduce:transform-none sm:p-5 " + (isCurrent ? "border-violet-400 ring-2 ring-violet-100" : "border-violet-100 hover:border-violet-300")}>
                  <div className="flex min-h-7 items-center justify-between gap-2 text-[11px] font-bold text-violet-700">
                    <span className="line-clamp-1">{plan.audience}</span>
                    {isCurrent ? <span className="shrink-0 rounded-full bg-violet-100 px-2 py-1 font-black">پلن فعال</span> : null}
                  </div>
                  <h3 className="mt-2 text-2xl font-black text-slate-950">{plan.name}</h3>
                  <p className="mt-1 line-clamp-2 min-h-12 text-xs leading-6 text-slate-600">{plan.description}</p>
                  <div className="mt-4 min-h-24 border-y border-slate-100 py-3">
                    <span className="block text-[11px] font-bold text-slate-500">مبلغ دوره {fa(Number(months))} ماهه</span>
                    <strong className="mt-1 block text-lg font-black text-slate-950">{price ? money(price.amount) : "قیمت تأیید نشده"}</strong>
                    <span className="mt-1 block text-[11px] text-slate-500">{price ? "مبلغ مصوب قابل بررسی پیش از پرداخت" : "تا تأیید قیمت، پرداخت این دوره ممکن نیست"}</span>
                  </div>
                  <div className="mt-3 flex-1 space-y-2">
                    {planHighlights[key].slice(0,4).map(feature => (
                      <p key={feature} className="flex items-start gap-2 text-xs font-semibold leading-6 text-slate-700">
                        <Check size={15} className="mt-1 shrink-0 text-violet-600" aria-hidden="true" /><span>{feature}</span>
                      </p>
                    ))}
                  </div>
                  <div className="mt-5 space-y-2">
                    <button type="button" onClick={() => setDetail({ type: "plan", key })}
                      className="flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-violet-200 text-xs font-black text-violet-700 transition-colors hover:border-violet-400 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500">جزئیات و شرایط</button>
                    {isCurrent ? (
                      <Link href={addWorkspace("/me/plus/subscriptions")} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 motion-reduce:transform-none">مدیریت و تمدید اشتراک <ArrowLeft size={15} /></Link>
                    ) : price && access ? (
                      <Link href={addWorkspace("/me/plus/payment")} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 motion-reduce:transform-none">بررسی و انتخاب پلن <CreditCard size={15} /></Link>
                    ) : (
                      <span className="flex min-h-11 items-center justify-center rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-500">فعلاً قابل خرید نیست</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {!pricesAvailable ? <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800">بخشی از قیمت‌های مصوب در دسترس نیست؛ مبلغ حدسی نمایش داده نمی‌شود.</p> : null}
          <div className="flex flex-wrap gap-3 text-xs font-black">
            <Link href={addWorkspace("/me/plus/subscriptions")} className="cursor-pointer rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700 transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600">سابقه و وضعیت اشتراک‌ها</Link>
            <Link href="/me/revenue" className="cursor-pointer rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700 transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600">سوابق مالی قدیمی</Link>
          </div>
        </section>
      ) : (
        <section aria-labelledby="plus-services-title" className="min-w-0">
          <div>
            <h2 id="plus-services-title" className="text-lg font-black sm:text-xl">کاتالوگ خدمات رواج پلاس</h2>
            <p className="mt-1 text-xs leading-6 text-slate-500">خدمات مستقل، امکانات داخل پلن و شرایط درخواست هر خدمت را جداگانه بررسی کن.</p>
          </div>
          {addonStates === null ? <p role="alert" className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs font-bold text-amber-800">وضعیت خدمات از مدیریت دریافت نشد؛ انجام سفارش تا بازیابی وضعیت قابل تأیید نیست.</p> : null}
          <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
            <div className="ravaj-connection-scroll flex max-w-full min-w-0 gap-1 overflow-x-auto rounded-2xl border border-violet-100 bg-white p-1">
              {PLUS_ADDON_CATEGORIES.map(cat => (
                <button type="button" key={cat.id} aria-pressed={category === cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={"min-h-10 shrink-0 cursor-pointer rounded-xl px-3 text-xs font-black transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 " + (category === cat.id ? "bg-violet-700 text-white hover:bg-violet-800" : "text-slate-600")}>{cat.title}</button>
              ))}
            </div>
            <button type="button" aria-label={searchOpen ? "بستن جست‌وجو" : "جست‌وجوی خدمات"} aria-expanded={searchOpen}
              onClick={() => {
                if (searchOpen) { setSearch(""); setSearchOpen(false); }
                else { setSearchOpen(true); window.requestAnimationFrame(() => searchRef.current?.focus()); }
              }}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-violet-700 text-white transition-[background-color,transform] hover:scale-105 hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 motion-reduce:transform-none">
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>
            <div className={"min-w-0 overflow-hidden transition-[width,opacity] duration-300 motion-reduce:transition-none " + (searchOpen ? "w-52 max-w-full opacity-100" : "w-0 opacity-0")}>
              <label htmlFor="plus-service-search" className="sr-only">جست‌وجو بین خدمات</label>
              <input ref={searchRef} id="plus-service-search" tabIndex={searchOpen ? 0 : -1} value={search}
                onChange={event => setSearch(event.target.value)} placeholder="نام یا نوع خدمت"
                className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 text-xs outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100" />
            </div>
          </div>
          <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.map(service => {
              const state = addonStates?.[service.id];
              const included = includedService(service.id, access);
              const enabled = Boolean(state?.enabled && addonStates);
              const ready = Boolean(state?.fulfillmentReady);
              const standalone = Boolean(state?.standaloneSaleEnabled);
              const offers = addonPrices.filter(p => p.code === service.id).sort((a,b) => a.amount-b.amount);
              const cheapest = offers[0];
              const action = directRoutes[service.id] ?? "/me/services?service=" + encodeURIComponent(service.id);
              const target = addWorkspace(standalone && ready && cheapest ? "/me/plus/addons" : action);
              return (
                <article key={service.id} className="flex min-w-0 flex-col rounded-[22px] border border-violet-100 bg-white p-4 shadow-sm transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md motion-reduce:transform-none">
                  <div className="flex items-start gap-3">
                    <span className={"grid size-10 shrink-0 place-items-center rounded-xl " + categoryStyles[service.category]}><service.Icon size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-black">{service.title}</h3>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">{service.description}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className={"rounded-lg px-2 py-1 " + (included ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600")}>{access === null ? "سهمیه نامشخص" : included ? "جزو پلن" : "خدمت تکی"}</span>
                    <span className={"rounded-lg px-2 py-1 " + (!enabled ? "bg-rose-50 text-rose-700" : ready ? "bg-violet-50 text-violet-700" : "bg-amber-50 text-amber-800")}>
                      {addonStates === null ? "وضعیت نامشخص" : !enabled ? "غیرفعال" : ready ? "آماده بررسی" : "نیازمند هماهنگی"}
                    </span>
                  </div>
                  <p className="mt-3 min-h-12 text-xs font-black leading-6 text-slate-700">
                    {cheapest ? money(cheapest.amount) + " / " + fa(cheapest.units) + " واحد" : "قیمت مستقل تأیید نشده"}
                    {cheapest?.termMonths ? <span className="block font-medium text-slate-500">دوره {fa(cheapest.termMonths)} ماهه</span> : null}
                  </p>
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                    <button type="button" onClick={() => setDetail({ type: "service", id: service.id })}
                      className="min-h-10 cursor-pointer rounded-xl border border-violet-200 px-2 text-xs font-black text-violet-700 transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">جزئیات</button>
                    {enabled && access ? (
                      <Link href={target} className="flex min-h-10 cursor-pointer items-center justify-center rounded-xl bg-violet-700 px-2 text-center text-xs font-black text-white transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 motion-reduce:transform-none">{included ? "استفاده" : standalone && ready && cheapest ? "بررسی خرید" : "درخواست بررسی"}</Link>
                    ) : <span className="flex min-h-10 items-center justify-center rounded-xl bg-slate-100 px-2 text-center text-xs font-bold text-slate-500">فعلاً غیرفعال</span>}
                  </div>
                </article>
              );
            })}
          </div>
          {services.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-violet-100 bg-white p-7 text-center">
              <CircleHelp size={26} className="mx-auto text-violet-500" />
              <p className="mt-2 text-sm font-black">خدمتی مطابق جست‌وجو پیدا نشد.</p>
              <button type="button" onClick={() => { setCategory("all"); setSearch(""); }} className="mt-3 min-h-10 cursor-pointer rounded-xl bg-violet-50 px-4 text-xs font-black text-violet-700 transition-colors hover:bg-violet-100">نمایش همه خدمات</button>
            </div>
          ) : null}
        </section>
      )}

      {modalPlan ? (
        <PlusDetailsDialog
          key={"plan-" + modalPlan.key}
          title={"امکانات پلن " + modalPlan.name}
          description={modalPlan.description}
          lines={[
            ...planHighlights[modalPlan.key],
            "سقف اعضای فضای کاری: " + fa(modalPlan.memberLimit) + " نفر",
            "فضای رسانه: " + fa(modalPlan.workspaceStorageMiB) + " مگابایت",
            "رسانه هر محتوا: " + fa(modalPlan.mediaMiBPerContent) + " مگابایت",
            "بوست هفت‌روزه در هر ماه: " + fa(modalPlan.workspace.sevenDayBoostsPerMonth),
            "جلسه مشاوره: " + fa(modalPlan.workspace.consultationMinutesPerMonth) + " دقیقه در ماه",
          ]}
          onClose={() => setDetail(null)}
        />
      ) : null}
      {modalService ? (
        <PlusDetailsDialog
          key={"service-" + modalService.id}
          title={modalService.title}
          description={modalService.details}
          lines={[
            "واحد خدمت: " + modalService.unit,
            serviceModalPrice ? "بسته مصوب: " + money(serviceModalPrice.amount) + " برای " + fa(serviceModalPrice.units) + " واحد" : "قیمت مستقل این خدمت تأیید نشده است.",
            !modalServiceState?.enabled ? "این خدمت فعلاً غیرفعال است." : !modalServiceState?.fulfillmentReady ? "زمان و ظرفیت اجرا باید توسط تیم رواج تأیید شود." : "آمادگی ارائه خدمت در تنظیمات ثبت شده است.",
            modalServiceState?.standaloneSaleEnabled ? "خرید مستقل فقط پس از استعلام معتبر و فعال بودن درگاه انجام می‌شود." : "ثبت درخواست به معنی خرید یا رزرو قطعی نیست.",
          ]}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </main>
  );
}
