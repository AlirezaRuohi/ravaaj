"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft, Check, Clock3, CreditCard, FileText, Info,
  LayoutGrid, Loader2, Package, RefreshCw, Search, ShieldCheck, Sparkles, X,
} from "lucide-react";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export type PlusSection = "plans" | "services" | "benefits" | "tracking";
type Plan = {
  key: string; name: string; description: string; audience: string;
  memberLimit: number; mediaMiB: number; storageMiB: number;
  price: number | null; currency: string; configured: boolean; purchaseEnabled: boolean;
  account: Record<string, number | boolean>; workspaceBenefits: Record<string, number | boolean>;
};
type Addon = {
  id: string; title: string; description: string; details: string;
  unit: string; category: string; image: string; enabled: boolean;
  deliveryReady: boolean; orderable: boolean;
};
type PlusPayload = {
  ok: true;
  workspace: { id: string; name: string; type: string };
  canManageFinance: boolean;
  current: { key: string; name: string; accessSource: string | null; periodEnd: string | null };
  usage: {
    members: { used: number; limit: number };
    storageBytes: { used: number; limit: number };
  };
  plans: Plan[];
  categories: Array<{ id: string; title: string }>;
  addons: Addon[];
};
type Billing = {
  ok: true; current: null | {
    id: string; accessSource: string; currentPeriodStart: string; currentPeriodEnd: string;
    plan: { name: string };
  };
  upcoming: null | { id: string; currentPeriodStart: string; currentPeriodEnd: string; plan: { name: string } };
  giftReview: Array<{ id: string; reason: string | null }>;
  billingHistory: Array<{
    id: string; payment: { orderCode: string; amount: number; status: string; createdAt: string };
    periodStart: string; periodEnd: string;
  }>;
};
const sections: Record<PlusSection, { title: string; subtitle: string }> = {
  plans: { title: "پلن‌ها و اشتراک", subtitle: "پلن فعلی، قیمت‌های ثبت‌شده و وضعیت اشتراک فضای کاری" },
  services: { title: "خدمات تکی", subtitle: "خدمات متناسب با نیازت را پیدا و بررسی کن" },
  benefits: { title: "امکانات من", subtitle: "امکانات و سهمیه‌های واقعی پلن" },
  tracking: { title: "پیگیری خدمات", subtitle: "وضعیت اشتراک‌ها و سفارش‌های خدمات" },
};
const tile = "plus-center-card min-w-0 rounded-[23px] border border-violet-100 bg-white p-4 shadow-[0_8px_28px_rgba(76,29,149,0.045)] sm:p-5";
const soft = "transition-[border-color,background-color,box-shadow,transform] duration-[225ms] ease-out motion-reduce:transition-none motion-reduce:transform-none hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-[0_16px_36px_rgba(76,29,149,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";
const action = "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 transition-colors hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-violet-600 disabled:cursor-not-allowed disabled:opacity-45";
const date = (v: string | null) => v ? new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(v)) : "ثبت نشده";
const formatNumber = (n: number) => n.toLocaleString("fa-IR");
const money = (amount: number, currency: string) => formatNumber(amount) + " " + (currency === "IRT" ? "تومان" : currency);
const bytes = (n: number) => n >= 1073741824 ? (n / 1073741824).toLocaleString("fa-IR", { maximumFractionDigits: 1 }) + " گیگابایت" : (n / 1048576).toLocaleString("fa-IR", { maximumFractionDigits: 1 }) + " مگابایت";
const benefits: Record<string, string[]> = {
  discover: ["گفت‌وگوی پیش از لانچ در محصولات دارای مجوز", "پیشنهادهای ویژه واجد شرایط", "راهنمای انتخاب محصول، یک درخواست ماهانه"],
  growth: ["مدیریت فضای کاری تا ۳ عضو", "آمار پیشرفته و بازخورد", "بوست و معرفی با ظرفیت مشروط"],
  peak: ["امکانات کشف و رشد", "مدیریت فضای کاری تا ۵ عضو", "گزارش هفتگی و ظرفیت معرفی بیشتر"],
};

const normalizeSearch = (value: string) => value.toLocaleLowerCase("fa")
  .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200d\u200e\u200f\s]+/g, " ").trim();
const accountFields: Array<[string, string, string?]> = [
  ["earlyPrivateMessages", "گفت‌وگوی پیش از عرضه"], ["partnerOffers", "پیشنهادهای همکاران"],
  ["productSelectionRequestsPerMonth", "راهنمای انتخاب محصول", "درخواست در ماه"],
  ["personalNotifications", "اعلان‌های شخصی"], ["adFree", "حذف تبلیغات مشمول"],
  ["prioritySupport", "پشتیبانی اولویت‌دار"],
];
const workspaceFields: Array<[string, string, string?]> = [
  ["customReactionsPerContent", "واکنش‌های سفارشی", "واکنش برای هر محتوا"],
  ["customFeedbackText", "فرم بازخورد سفارشی"],
  ["advancedConversationManagement", "مدیریت پیشرفته گفت‌وگو"],
  ["advancedAnalyticsAndExport", "گزارش و خروجی آمار پیشرفته"],
  ["premiumProfileDesigns", "طرح‌ها و نشان‌های ویژه"],
  ["weeklyPerformanceDigest", "گزارش هفتگی عملکرد"],
  ["sevenDayBoostsPerMonth", "بوست هفت‌روزه", "در ماه"],
  ["linkedinPostsPerMonth", "معرفی لینکدین", "پست در ماه"],
  ["articlesPerPeriod", "مقاله معرفی", "مقاله در هر دوره"],
  ["articlePeriodMonths", "دوره مقاله", "ماه"],
  ["articleMinConsecutiveMonths", "حداقل تداوم مقاله", "ماه"],
  ["followerCampaignsPerMonth", "کمپین دنبال‌کنندگان", "کمپین در ماه"],
  ["followerRecipientsPerMonth", "ظرفیت مخاطبان کمپین", "نفر در ماه"],
  ["consultationMinutesPerMonth", "مشاوره", "دقیقه در ماه"],
];
const describeQuota = (v: boolean | number, unit?: string) => typeof v === "boolean"
  ? v ? "شامل پلن" : "در این پلن نیست" : v > 0 ? formatNumber(v) + (unit ? " " + unit : "") : "بدون سهمیه";
const paymentStatus = (status: string): [string, string] => ({
  created: ["ثبت اولیه", "bg-slate-100 text-slate-700"],
  pending_gateway: ["در انتظار بررسی", "bg-amber-50 text-amber-800"],
  success: ["تأییدشده", "bg-emerald-50 text-emerald-800"],
  failed: ["ناموفق", "bg-rose-50 text-rose-800"],
  refunded: ["بازگشت وجه", "bg-slate-100 text-slate-700"],
} as Record<string, [string, string]>)[status] ?? ["در حال بررسی", "bg-amber-50 text-amber-800"];
export default function PlusCenterClient({ section }: { section: PlusSection }) {
  const query = useSearchParams();
  const workspaceId = query.get("workspace")?.trim() || "";
  const [data, setData] = useState<PlusPayload | null>(null);
  const [dataWorkspaceKey, setDataWorkspaceKey] = useState<string | null>(null);
  const [closing, setClosing] = useState<"plan" | "addon" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState<Addon | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const dialog = useRef<HTMLDivElement | null>(null);
  const searchInput = useRef<HTMLInputElement | null>(null);
  const [billing, setBilling] = useState<Billing | null>(null);
  const [billingError, setBillingError] = useState("");
  const [billingLoading, setBillingLoading] = useState(false);
  const billingWorkspaceId = !loading && !error && dataWorkspaceKey === workspaceId ? data?.workspace.id : null;
  const closePlan = useCallback(() => {
    setClosing("plan");
    window.setTimeout(() => { setSelectedPlan(null); setClosing(null); }, 180);
  }, []);
  const closeAddon = useCallback(() => {
    setClosing("addon");
    window.setTimeout(() => { setSelected(null); setClosing(null); }, 180);
  }, []);


  useEffect(() => {
    const controller = new AbortController();
    const cancel = scheduleEffectTask(async () => {
      setLoading(true);
      setError(""); setData(null); setDataWorkspaceKey(null);
      setSelected(null); setSelectedPlan(null); setClosing(null);
      setBilling(null); setBillingError("");
      try {
        const args = new URLSearchParams();
        if (workspaceId) args.set("workspaceId", workspaceId);
        const response = await fetch("/api/me/revenue/plus" + (args.size ? "?" + args : ""), {
          signal: controller.signal, credentials: "same-origin", cache: "no-store",
        });
        const body = await response.json() as PlusPayload & { message?: string };
        if (!response.ok || !body.ok) throw new Error(body.message || "دریافت اطلاعات ناموفق بود.");
        if (!controller.signal.aborted) { setDataWorkspaceKey(workspaceId); setData(body); }
      } catch (cause) {
        if (!controller.signal.aborted) { setData(null); setError(cause instanceof Error ? cause.message : "اطلاعات رواج پلاس دریافت نشد."); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    });
    return () => { cancel(); controller.abort(); };
  }, [workspaceId, refresh]);

  useEffect(() => {
    if (section !== "tracking" || !billingWorkspaceId || !data?.canManageFinance) return;
    const controller = new AbortController();
    const cancel = scheduleEffectTask(async () => {
      setBillingLoading(true); setBillingError(""); setBilling(null);
      try {
        const args = new URLSearchParams();
        args.set("workspaceId", billingWorkspaceId);
        const response = await fetch("/api/me/revenue/subscriptions?" + args, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        const body = await response.json() as Billing & { message?: string };
        if (!response.ok || !body.ok) throw new Error(body.message || "سوابق دریافت نشد.");
        if (!controller.signal.aborted) setBilling(body);
      } catch (cause) {
        if (!controller.signal.aborted) { setBilling(null); setBillingError(cause instanceof Error ? cause.message : "دریافت سوابق ناموفق بود."); }
      } finally { if (!controller.signal.aborted) setBillingLoading(false); }
    });
    return () => { cancel(); controller.abort(); };
  }, [section, billingWorkspaceId, data?.canManageFinance]);

  useEffect(() => {
    if (!selected && !selectedPlan) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); if (selectedPlan) closePlan(); else closeAddon(); return; }
      if (event.key !== "Tab") return;
      const focusable = dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!focusable?.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    const frame = requestAnimationFrame(() => dialog.current?.querySelector<HTMLElement>("button")?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", keydown);
      cancelAnimationFrame(frame);
      opener.current?.focus();
    };
  }, [selected, selectedPlan, closePlan, closeAddon]);

  const filtered = useMemo(() => (data?.addons ?? []).filter((item) =>
    (filter === "all" || item.category === filter)
    && normalizeSearch([item.title, item.description, item.details, item.unit].join(" ")).includes(normalizeSearch(search))
  ), [data?.addons, filter, search]);

  const resetSearch = () => { setSearch(""); setFilter("all"); };
  const openDetail = (item: Addon, event: MouseEvent<HTMLButtonElement>) => {
    opener.current = event.currentTarget;
    setSelected(item);
  };
  const visibleData = !loading && !error && dataWorkspaceKey === workspaceId ? data : null;
  const currentKey = visibleData?.current.key || "free";
  const title = sections[section];
  const currentPlan = visibleData?.plans.find((plan) => plan.key === currentKey);
  const free = !visibleData?.current || currentKey === "free";

  return <main dir="rtl" className="w-full min-w-0 max-w-full space-y-4 pb-10">
    <DashboardPageHeader eyebrow="رواج پلاس" title={title.title} subtitle={title.subtitle} icon={Sparkles} />
    {error ? <section role="alert" className={tile + " flex flex-wrap items-center justify-between gap-3 border-rose-200"}>
      <p className="min-w-0 text-sm font-bold text-rose-700">{error}</p>
      <button className={action} onClick={() => setRefresh(v => v + 1)} type="button"><RefreshCw className="h-4 w-4"/> تلاش مجدد</button>
    </section> : null}
    {loading ? <div role="status" className={tile + " flex items-center gap-3 text-sm font-bold text-slate-500"}>
      <Loader2 className="h-5 w-5 animate-spin text-violet-600"/> در حال دریافت اطلاعات فضای کاری…
    </div> : null}
    {visibleData ? <>
      <section className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-violet-50/60 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-500">فضای کاری انتخاب‌شده</p>
          <p className="mt-1 truncate text-sm font-black text-slate-900">{visibleData.workspace.name}</p>
        </div>
        <span className="rounded-xl bg-white px-3 py-2 text-xs font-black text-violet-700">{visibleData.current.name}</span>
      </section>
      {section === "plans" ? <>
        {free ? <div className={tile + " " + soft + " flex min-w-0 flex-wrap items-center justify-between gap-2 py-3"}>
          <p className="flex items-center gap-2 text-sm font-black text-slate-800"><ShieldCheck className="h-4 w-4 text-emerald-600" /> پلن رایگان <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] text-emerald-700">فعال</span></p>
          <span className="text-xs font-bold text-slate-500">امکانات پایه حساب و فضای کاری</span>
        </div> : <div className={tile + " flex flex-wrap items-center justify-between gap-2 py-3"}>
          <p className="text-sm font-black text-violet-800">اشتراک فعلی: {visibleData.current.name}</p>
          <p className="text-xs font-bold text-slate-600">پایان دوره: {date(visibleData.current.periodEnd)}</p>
        </div>}
        <div className="grid min-w-0 gap-4 md:grid-cols-3">
          {visibleData.plans.filter(p => p.key !== "free").map(plan => {
            const active = plan.key === currentKey;
            return <article key={plan.key} className={tile + " " + soft + " flex min-w-0 flex-col"}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-black text-slate-950">{plan.name}</h2>
                {active ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-700">پلن فعلی</span> :
                  <Sparkles aria-hidden="true" className="h-5 w-5 text-violet-600"/>}
              </div>
              <p className="mt-2 min-h-12 text-xs font-bold leading-6 text-slate-600">{plan.description}</p>
              <div className="mt-3 min-h-20 rounded-2xl bg-violet-50/60 p-3">
                <p className="text-[11px] font-bold text-slate-500">قیمت ثبت‌شده ماهانه</p>
                <p className="mt-1 text-lg font-black text-violet-900">{plan.price != null ? money(plan.price, plan.currency) : "قیمت هنوز اعلام نشده"}</p>
              </div>
              <ul className="mt-4 flex-1 space-y-2">
                {(benefits[plan.key] || []).map(text => <li key={text} className="flex items-start gap-2 text-xs font-bold leading-6 text-slate-600"><Check className="mt-1 h-4 w-4 shrink-0 text-violet-600"/>{text}</li>)}
              </ul>
              <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] font-bold text-slate-500">{formatNumber(plan.memberLimit)} عضو · {formatNumber(plan.storageMiB)} مگابایت فضای مشترک</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={action + " flex-1"} onClick={e => { opener.current = e.currentTarget; setSelectedPlan(plan); }}><Info className="h-4 w-4"/> جزئیات پلن</button>
                {active ? <span className="inline-flex min-h-10 items-center rounded-xl bg-emerald-50 px-3 text-xs font-black text-emerald-700">فعال</span> :
                  <span className="inline-flex min-h-10 items-center rounded-xl bg-slate-100 px-3 text-[11px] font-black text-slate-600">فروش هنوز فعال نیست</span>}
              </div>
            </article>;
          })}
        </div>
      </> : null}

      {section === "services" ? <>
        <section className={tile + " space-y-3"}>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
            <div className="ravaj-connection-scroll flex min-w-0 w-full flex-1 gap-2 overflow-x-auto py-1">
              {visibleData.categories.map(cat => <button type="button" key={cat.id} onClick={() => setFilter(cat.id)}
                aria-pressed={filter === cat.id}
                className={"min-h-10 shrink-0 cursor-pointer rounded-xl px-3 text-xs font-black transition-[color,background-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-violet-600 " + (filter === cat.id ? "bg-violet-700 text-white shadow-sm" : "bg-slate-50 text-slate-600 hover:bg-violet-50 hover:text-violet-700")}>{cat.title}</button>)}
            </div>
            <div className="flex min-w-0 shrink-0 items-center justify-end gap-2 max-sm:w-full">
              <div className={"overflow-hidden transition-[width,opacity] duration-200 motion-reduce:transition-none " + (searchOpen ? "w-full opacity-100 sm:w-52" : "w-0 opacity-0")}>
                <input ref={searchInput} className="w-full min-w-0 rounded-xl border border-violet-200 px-3 py-2.5 text-xs outline-none focus:border-violet-500" value={search} onChange={e => setSearch(e.target.value)} placeholder="جست‌وجوی خدمت" aria-label="جست‌وجوی خدمات رواج پلاس" tabIndex={searchOpen ? 0 : -1}/>
              </div>
              <button type="button" onClick={() => {
                if (searchOpen) setSearch("");
                setSearchOpen(!searchOpen);
                if (!searchOpen) requestAnimationFrame(() => searchInput.current?.focus());
              }} className={action + " shrink-0"} aria-label={searchOpen ? "بستن جست‌وجو" : "بازکردن جست‌وجو"} aria-expanded={searchOpen}>
                {searchOpen ? <X className="h-4 w-4"/> : <Search className="h-4 w-4"/>}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-500"><span>{formatNumber(filtered.length)} نتیجه از {formatNumber(visibleData.addons.length)} خدمت</span>{search || filter !== "all" ? <button className={action} type="button" onClick={resetSearch}>نمایش همه خدمات</button> : null}</div>
        </section>
        {filtered.length ? <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(item => <article key={item.id} className={tile + " " + soft + " flex min-w-0 flex-col"}>
            <div className="flex items-start gap-3">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-violet-50">
                <Image src={"/images/rawag-plus/addons/" + item.image} alt="" fill sizes="64px" className="object-cover"/>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-black leading-6 text-slate-950">{item.title}</h2>
                <p className="mt-1 text-xs font-bold leading-5 text-slate-500">{item.unit}</p>
              </div>
            </div>
            <p className="mt-3 line-clamp-2 min-h-10 flex-1 text-xs font-bold leading-6 text-slate-600">{item.description}</p>
            <p className="mt-3 text-[11px] font-black text-slate-500">{!item.enabled ? "موقتاً غیرفعال" : !item.deliveryReady ? "در حال آماده‌سازی" : !item.orderable ? "قابل مشاهده؛ فروش هنوز فعال نیست" : "قابل سفارش"}</p>
            <button type="button" onClick={e => openDetail(item,e)} disabled={!item.enabled} className={action + " mt-3 w-full"}>{item.enabled ? "جزئیات خدمت" : "جزئیات غیرفعال"} <ArrowLeft className="h-4 w-4"/></button>
          </article>)}
        </div> : <section className={tile + " space-y-3 text-xs font-bold text-slate-500"}><p>خدمتی با این عبارت و دسته‌بندی پیدا نشد.</p><button type="button" className={action} onClick={resetSearch}>پاک‌کردن فیلترها و نمایش همه خدمات</button></section>}
      </> : null}

      {section === "benefits" ? <>
        <section className="grid min-w-0 gap-3 sm:grid-cols-2">
          {[{label:"اعضا و دعوت‌های رزروشده",used:visibleData.usage.members.used,limit:visibleData.usage.members.limit,format:formatNumber},
            {label:"فضای رسانه‌ای",used:visibleData.usage.storageBytes.used,limit:visibleData.usage.storageBytes.limit,format:bytes}].map(item => <article key={item.label} className={tile}>
              <h2 className="text-sm font-black text-slate-900">{item.label}</h2>
              <p className="mt-3 text-sm font-bold text-slate-600">{item.format(item.used)} از {item.format(item.limit)}</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100"><div className="h-full rounded-full bg-violet-600" style={{width:Math.min(100,Math.round(100*item.used/Math.max(1,item.limit)))+"%"}}/></div>
            </article>)}
        </section>
        <section className={tile}>
          <h2 className="text-base font-black text-slate-950">امکانات پلن فعلی</h2>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-500">سقف‌ها و امکانات مطابق قرارداد پلن فضای کاری نمایش داده می‌شوند.</p>
          {currentPlan ? <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
              <h3 className="font-black text-violet-900">ظرفیت پلن</h3>
              <p className="mt-2 text-xs font-bold leading-7 text-slate-700">عضو: {formatNumber(currentPlan.memberLimit)} · رسانه در هر محتوا: {formatNumber(currentPlan.mediaMiB)} مگابایت · فضای کاری: {formatNumber(currentPlan.storageMiB)} مگابایت</p>
            </div>
            <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
              <h3 className="font-black text-violet-900">امکانات تعریف‌شده در قرارداد</h3>
              <p className="mt-2 text-xs font-bold leading-7 text-slate-700">{[...accountFields.map(([key, label]) => currentPlan.account[key] ? label : null), ...workspaceFields.map(([key, label]) => currentPlan.workspaceBenefits[key] ? label : null)].filter(Boolean).slice(0, 7).join(" · ") || "امکانات پایه رواج"}</p>
              <p className="mt-2 text-[11px] text-slate-500">مشمول‌بودن در پلن به معنی انجام خودکار خدمات اجرایی نیست.</p>
            </div>
          </div> : null}
          {currentKey !== "free" && currentPlan ? <p className="mt-4 rounded-xl bg-violet-50 p-3 text-xs font-bold text-violet-800">سقف‌های فعلی مطابق پلن {currentPlan.name} نمایش داده می‌شوند.</p> : null}
        </section>
      </> : null}

      {section === "tracking" ? <>
        {!visibleData.canManageFinance ? <section className={tile}><ShieldCheck className="h-5 w-5 text-violet-600"/><p className="mt-2 text-sm font-bold text-slate-600">نمایش رسیدهای مالی فقط برای مالک، مدیر یا مسئول مالی فضای کاری مجاز است.</p></section> : billingLoading ? <section className={tile + " text-xs font-bold text-slate-500"}><Loader2 className="ml-2 inline h-4 w-4 animate-spin"/> در حال دریافت سوابق…</section> : billingError ? <section role="alert" className={tile + " border-rose-200"}><p className="text-sm font-bold text-rose-700">{billingError}</p><button className={action + " mt-3"} type="button" onClick={()=>setRefresh(v=>v+1)}>تلاش دوباره</button></section> : billing ? <>
          {billing.current ? <section className={tile}>
            <h2 className="flex items-center gap-2 text-base font-black text-slate-900"><Check className="h-5 w-5 text-emerald-600"/> اشتراک جاری</h2>
            <p className="mt-3 text-sm font-bold text-slate-600">{billing.current.plan.name} · {billing.current.accessSource === "gift" ? "هدیه" : "اشتراک"}</p>
            <p className="mt-1 text-xs font-bold text-slate-500">تا {date(billing.current.currentPeriodEnd)}</p>
          </section> : <p className={tile + " text-xs font-bold text-slate-500"}>اشتراک فعالی ثبت نشده است.</p>}
          {billing.upcoming ? <section className={tile}><Clock3 className="inline h-4 w-4 text-violet-600"/><strong className="mr-2 text-sm">دوره بعدی: {billing.upcoming.plan.name}</strong><p className="mt-2 text-xs font-bold text-slate-500">شروع: {date(billing.upcoming.currentPeriodStart)}</p></section> : null}
          {billing.giftReview.length ? <p className={tile + " border-amber-200 text-xs font-bold text-amber-800"}>یک یا چند هدیه به بررسی ادمین نیاز دارد؛ تا رفع تعارض، دسترسی فعال فرض نمی‌شود.</p> : null}
          <section className={tile}>
            <h2 className="flex items-center gap-2 text-base font-black text-slate-900"><CreditCard className="h-5 w-5 text-violet-600"/> رسیدها و پرداخت‌ها</h2>
            {billing.billingHistory.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{billing.billingHistory.map(item => <article key={item.id} className="min-w-0 rounded-xl border border-slate-100 p-3 text-xs">
              <p className="font-black text-slate-900">{money(item.payment.amount,"IRT")}</p>
              <p className="mt-1 font-bold text-slate-500">وضعیت: <span className={"inline-flex rounded-full px-2 py-1 " + paymentStatus(item.payment.status)[1]}>{paymentStatus(item.payment.status)[0]}</span> · {date(item.payment.createdAt)}</p>
              <p className="mt-2 break-all font-mono text-[11px] text-slate-500" dir="ltr">{item.payment.orderCode}</p>
            </article>)}</div> : <p className="mt-3 text-xs font-bold text-slate-500">رسید اشتراکی ثبت نشده است.</p>}
          </section>
        </> : <section className={tile + " text-xs font-bold text-slate-500"}>داده‌ای دریافت نشد. دوباره تلاش کن.</section>}
        <section className={tile + " border-amber-100"}>
          <h2 className="text-sm font-black text-slate-900">درخواست‌های اجرایی رواج پلاس</h2>
          <p className="mt-2 text-xs font-bold leading-6 text-slate-600">درخواست جدیدی برای خدمات اجرایی این فضای کاری نمایش داده نشده است. سفارش‌های قدیمی ابزارهای رشد را از بخش رشد و درآمد پیگیری کن.</p>
        </section>
      </> : null}
    </> : null}
    {selectedPlan && visibleData ? <div className="fixed inset-0 z-[110] flex items-end justify-center p-3 sm:items-center sm:p-5" role="presentation">
      <button type="button" className="absolute inset-0 cursor-pointer bg-slate-950/55 backdrop-blur-[3px]" aria-label="بستن جزئیات پلن" onClick={closePlan}/>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="plus-plan-dialog-title" className={"relative z-10 flex max-h-[90dvh] w-full max-w-xl min-w-0 flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_25px_70px_rgba(15,23,42,0.25)] " + (closing === "plan" ? "plus-dialog-exit" : "plus-dialog-enter")}>
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <h2 id="plus-plan-dialog-title" className="font-black text-slate-950">جزئیات پلن {selectedPlan.name}</h2>
          <button type="button" aria-label="بستن" className={action} onClick={closePlan}><X className="h-4 w-4"/></button>
        </div>
        <div className="ravaj-connection-scroll min-h-0 overflow-y-auto p-5 text-xs font-bold leading-7 text-slate-600">
          <p>{selectedPlan.description}</p>
          <p className="mt-2">مناسب برای: {selectedPlan.audience}</p>
          <p className="mt-2">اعضا: {formatNumber(selectedPlan.memberLimit)} · رسانه برای هر محتوا: {formatNumber(selectedPlan.mediaMiB)} مگابایت · فضای کاری: {formatNumber(selectedPlan.storageMiB)} مگابایت</p>
          <p className="mt-3 rounded-xl bg-violet-50 p-3 font-black text-violet-900">{selectedPlan.price != null ? "قیمت ثبت‌شده ماهانه: "+money(selectedPlan.price,selectedPlan.currency) : "قیمت هنوز اعلام نشده است."}</p>
          <ul className="mt-3 space-y-2">{(benefits[selectedPlan.key] || []).map(x=><li key={x} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-violet-700"/>{x}</li>)}</ul>
          <div className="mt-4 space-y-4">
            <section className="rounded-xl border border-violet-100 p-3">
              <h3 className="text-sm font-black text-slate-900">امکانات حساب</h3>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">{accountFields.map(([key, label, unit]) => <div key={key} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1"><dt>{label}</dt><dd className="font-black text-violet-800">{describeQuota(selectedPlan.account[key], unit)}</dd></div>)}</dl>
            </section>
            <section className="rounded-xl border border-violet-100 p-3">
              <h3 className="text-sm font-black text-slate-900">امکانات فضای کاری و شرایط ظرفیت</h3>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">{workspaceFields.map(([key, label, unit]) => <div key={key} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1"><dt>{label}</dt><dd className="font-black text-violet-800">{describeQuota(selectedPlan.workspaceBenefits[key], unit)}</dd></div>)}</dl>
            </section>
          </div>
          <p className="mt-3">فروش پلن به فعال‌بودن پرداخت وابسته است. خدمات اجرایی بر اساس شرایط و ظرفیت همان خدمت بررسی می‌شوند.</p>
        </div>
        <div className="border-t border-slate-100 p-4"><button type="button" className={action+" w-full"} onClick={closePlan}>بستن</button></div>
      </div>
    </div> : null}
    {selected && visibleData ? <div className="fixed inset-0 z-[110] flex items-end justify-center p-3 sm:items-center sm:p-5" role="presentation">
      <button type="button" aria-label="بستن جزئیات" className="absolute inset-0 cursor-pointer bg-slate-950/55 backdrop-blur-[3px]" onClick={closeAddon}/>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="plus-addon-dialog-title" className={"relative z-10 flex max-h-[90dvh] w-full max-w-xl min-w-0 flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_25px_70px_rgba(15,23,42,0.25)] " + (closing === "addon" ? "plus-dialog-exit" : "plus-dialog-enter")}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <h2 id="plus-addon-dialog-title" className="min-w-0 text-lg font-black text-slate-950">{selected.title}</h2>
          <button type="button" aria-label="بستن" className={action + " shrink-0"} onClick={closeAddon}><X className="h-4 w-4"/></button>
        </div>
        <div className="ravaj-connection-scroll min-h-0 overflow-y-auto px-5 py-4">
          <p className="text-sm font-bold leading-8 text-slate-600">{selected.details}</p>
          <p className="mt-4 rounded-xl bg-violet-50 p-3 text-xs font-black text-violet-800">واحد خدمت: {selected.unit}</p>
          <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-700">{selected.orderable ? "وضعیت سفارش: قابل انجام" : !selected.enabled ? "این خدمت فعلاً غیرفعال است." : !selected.deliveryReady ? "این خدمت هنوز آماده ارائه نیست." : "جزئیات فعال است؛ فروش این خدمت هنوز باز نشده است."}</p>
        </div>
        <div className="border-t border-slate-100 p-4"><button type="button" className={action + " w-full"} onClick={closeAddon}>متوجه شدم <Check className="h-4 w-4"/></button></div>
      </div>
    </div> : null}
  </main>;
}
