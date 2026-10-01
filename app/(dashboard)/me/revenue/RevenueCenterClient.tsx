"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, BarChart3, BriefcaseBusiness, Check, Loader2, Rocket, Sparkles } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type View = "overview" | "promotions" | "pro" | "insights";
type WorkspaceSummary = { id: string; displayName: string; type: "personal" | "organization" };
type RevenueMetrics = {
  hamrahiGmv: number;
  hamrahiFeeRevenue: number;
  refundedAmount: number;
  pendingSettlement: number;
  promotionSpend: number;
  subscriptionSpend: number;
  b2bSpend: number;
  promotionOrders: number;
  campaignCount: number;
};
type OverviewResponse = { ok: true; workspace: WorkspaceSummary; metrics: RevenueMetrics };
type PromotionPackage = { id: string; key: string; title: string; description?: string | null; price: number; active: boolean; durationDays: number; placement: string };
type PromotionProduct = { id: string; slug: string; title: string; status: string; coverImage?: string | null };
type PromotionOrder = { id: string; price: number; status: string; product: { slug: string; title: string }; package: { title: string; placement: string; durationDays: number } };
type PromotionsResponse = { ok: true; canPurchase: boolean; pricingConfigured: boolean; packages: PromotionPackage[]; products: PromotionProduct[]; orders: PromotionOrder[] };
type PlanRow = { id: string; key: string; name: string; description?: string | null; monthlyPrice: number; yearlyPrice: number; active: boolean; entitlements: unknown };
type SubscriptionRow = { id: string; status: string; accessSource: string; billingCycle: "monthly" | "yearly"; currentPeriodStart: string; currentPeriodEnd: string; cancelAtPeriodEnd: boolean; plan: PlanRow };
type BillingHistoryRow = {
  id: string;
  periodStart: string;
  periodEnd: string;
  subscription: { id: string; accessSource: string; plan: { key: string; name: string } };
  payment: { orderCode: string; amount: number; status: string; gatewayRef: string | null; createdAt: string };
};
type SubscriptionsResponse = { ok: true; canPurchase: boolean; canViewBillingHistory: boolean; pricingConfigured: boolean; salesEnabled: boolean; plans: PlanRow[]; current: SubscriptionRow | null; upcoming: SubscriptionRow | null; billingHistory: BillingHistoryRow[] };
type EntitlementsResponse = {
  ok: true;
  workspaceId: string;
  plan: { key: string; name: string };
  limits: {
    analyticsHistoryDays: number;
    productGalleryImages: number;
    workspaceStorageBytes: number;
    managingMembers: number;
    activeFeedbackFormsPerEntity: number;
    activePerformanceAlertRules: number;
    activeSpecialOffersPerProduct: number;
  };
  usage: {
    managingMembers: { active: number; pendingInvites: number; used: number; limit: number };
    storageBytes: { used: number; limit: number };
    productGalleryImages: { limit: number };
    analyticsHistoryDays: { limit: number };
  };
};
type InsightProduct = { id: string; slug: string; title: string; description?: string | null; price: number; status: string };
type InsightPurchase = { id: string; insightProductId: string; accessExpiresAt?: string | null; insightProduct: InsightProduct };
type InsightsResponse = { ok: true; eligible: boolean; canPurchase: boolean; products: InsightProduct[]; purchases: InsightPurchase[] };

const entitlementLabels: Record<string, string> = {
  basic_analytics: "آمار پایه",
  products: "ثبت و مدیریت محصول",
  needs: "ثبت و مدیریت نیاز",
  campaigns: "ساخت همراهی",
  advanced_analytics: "تحلیل پیشرفته",
  traffic_sources: "منابع ورودی و Attribution",
  data_export: "خروجی داده",
  advanced_profile: "پروفایل حرفه‌ای",
  team_features: "امکانات پیشرفته تیم",
  priority_support: "پشتیبانی اولویت‌دار",
};

function money(value: unknown) {
  const n = Number(value ?? 0);
  return `${Number.isFinite(n) ? n.toLocaleString("fa-IR") : "۰"} تومان`;
}

function faDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

function formatBytes(value: number) {
  const gib = value / (1024 * 1024 * 1024);
  if (gib >= 1) return `${gib.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} گیگابایت`;
  const mib = value / (1024 * 1024);
  return `${mib.toLocaleString("fa-IR", { maximumFractionDigits: 0 })} مگابایت`;
}

function usagePercent(used: number, limit: number) {
  if (limit <= 0) return used > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

function listEntitlements(value: unknown) {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (!value || typeof value !== "object") return [];
  return Object.entries(value as Record<string, unknown>).filter(([, enabled]) => enabled === true).map(([key]) => key);
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: "include", cache: "no-store" });
  const data = await res.json().catch(() => ({})) as { message?: string } & Partial<T>;
  if (!res.ok) throw new Error(data.message || "دریافت اطلاعات ناموفق بود.");
  return data as T;
}

export default function RevenueCenterClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedView = searchParams.get("view");
  const initialView: View = requestedView === "promotions" || requestedView === "pro" || requestedView === "insights" ? requestedView : "overview";
  const [view, setView] = useState<View>(initialView);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [promotions, setPromotions] = useState<PromotionsResponse | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionsResponse | null>(null);
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [entitlements, setEntitlements] = useState<EntitlementsResponse | null>(null);
  const [busy, setBusy] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [productId, setProductId] = useState("");
  const [packageKey, setPackageKey] = useState("");

  useEffect(() => {
    const next: View = requestedView === "promotions" || requestedView === "pro" || requestedView === "insights" ? requestedView : "overview";
    setView(next);
  }, [requestedView]);

  const selectView = (next: View) => {
    setView(next);
    router.push(`/me/revenue?view=${encodeURIComponent(next)}`);
  };

  const load = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      const [a, b, c, d, e] = await Promise.all([
        getJson<OverviewResponse>("/api/me/revenue/overview"),
        getJson<PromotionsResponse>("/api/me/revenue/promotions"),
        getJson<SubscriptionsResponse>("/api/me/revenue/subscriptions"),
        getJson<InsightsResponse>("/api/me/revenue/insights"),
        getJson<EntitlementsResponse>("/api/me/revenue/entitlements"),
      ]);
      setOverview(a);
      setPromotions(b);
      setSubscriptions(c);
      setInsights(d);
      setEntitlements(e);
      setProductId((current) => current || b.products[0]?.id || "");
      setPackageKey((current) => current || b.packages.find((item) => item.active && item.price > 0)?.key || b.packages[0]?.key || "");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دریافت اطلاعات ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(() => load()), [load]);
  useEffect(() => {
    if (requestedView === "promotions" || requestedView === "pro" || requestedView === "insights" || requestedView === "overview") {
      return scheduleEffectTask(() => setView(requestedView));
    }
  }, [requestedView]);


  async function createPromotion() {
    if (!productId || !packageKey || actionBusy) return;
    setActionBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/me/revenue/promotions", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, packageKey }) });
      const data = await res.json() as { message?: string; checkoutHref?: string };
      if (!res.ok) throw new Error(data.message || "ساخت سفارش ناموفق بود.");
      if (data.checkoutHref) window.location.href = data.checkoutHref;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ساخت سفارش ناموفق بود.");
      setActionBusy(false);
    }
  }


  if (busy) return <div dir="rtl" className="grid min-h-[45vh] place-items-center"><Loader2 className="h-7 w-7 animate-spin text-violet-700" /></div>;

  const metrics = overview?.metrics;
  const workspace = overview?.workspace;
  const tabs: Array<{ id: View; label: string; icon: typeof Rocket }> = [
    { id: "overview", label: "نمای کلی", icon: BarChart3 },
    { id: "promotions", label: "افزایش دیده‌شدن", icon: Rocket },
    { id: "pro", label: "رواج پلاس", icon: Sparkles },
    ...(insights?.purchases?.length ? [{ id: "insights" as const, label: "گزارش‌های قبلی", icon: BriefcaseBusiness }] : []),
  ];

  return (
    <main dir="rtl" className="w-full">
      <div className="mx-auto max-w-6xl">
        <header>
          <Link href="/me" className="inline-flex items-center gap-1 text-xs font-black text-violet-700 no-underline"><ArrowRight className="h-4 w-4" /> نمای کلی</Link>
          <h1 className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl">رشد و درآمد</h1>
          <p className="mt-1 text-sm font-bold text-slate-500">خدمات رشد، رواج پلاس و وضعیت مالی فضای کاری.</p>
        </header>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => selectView(id)} className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${view === id ? "bg-violet-700 text-white" : "border border-violet-100 bg-white text-slate-600"}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>

        {message ? <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-black leading-6 text-amber-800">{message}</div> : null}

        {view === "overview" ? (
          <section className="mt-5 space-y-5">
            <div className="rounded-[28px] border border-violet-100 bg-white p-5">
              <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black text-slate-400">حساب فعال</p><h2 className="mt-1 text-lg font-black text-slate-950">{workspace?.displayName || "رواج"}</h2></div><Link href="/me/workspaces" className="rounded-xl border border-violet-100 px-3 py-2 text-xs font-black text-violet-700 no-underline">مدیریت حساب و تیم</Link></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric label="مبلغ جذب‌شده همراهی‌ها" value={money(metrics?.hamrahiGmv)} />
              <Metric label="کارمزد رواج در همراهی" value={money(metrics?.hamrahiFeeRevenue)} />
              <Metric label="در انتظار تسویه" value={money(metrics?.pendingSettlement)} />
              <Metric label="بازپرداخت" value={money(metrics?.refundedAmount)} />
              <Metric label="هزینه Promotion" value={money(metrics?.promotionSpend)} />
              <Metric label="هزینه اشتراک" value={money(metrics?.subscriptionSpend)} />
              <Metric label="خریدهای قبلی بینش بازار" value={money(metrics?.b2bSpend)} />
              <Metric label="سفارش Promotion" value={Number(metrics?.promotionOrders ?? 0).toLocaleString("fa-IR")} />
            </div>
            <div className="rounded-[28px] border border-emerald-100 bg-emerald-50/60 p-5 text-sm font-bold leading-7 text-emerald-900"><strong className="font-black">شفافیت مالی:</strong> مبلغ جذب‌شده همراهی (GMV) درآمد رواج نیست. درآمد رواج فقط از کارمزد موفقیت و خرید خدمات رشد محاسبه می‌شود.</div>
          </section>
        ) : null}

        {view === "promotions" ? (
          <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_.9fr]">
            <div className="rounded-[28px] border border-violet-100 bg-white p-5">
              <div className="flex items-center gap-2"><Rocket className="h-5 w-5 text-violet-700" /><h2 className="font-black">افزایش دیده‌شدن محصول</h2></div>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">Promotion هیچ‌وقت جای «محصولات برتر» ارگانیک را نمی‌خرد و در سایت با برچسب «ویژه / Sponsored» نمایش داده می‌شود.</p>
              <div className="mt-4 grid gap-3">
                <label className="text-xs font-black text-slate-600">محصول<select value={productId} onChange={(event) => setProductId(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold">{(promotions?.products ?? []).map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}</select></label>
                <label className="text-xs font-black text-slate-600">پکیج<select value={packageKey} onChange={(event) => setPackageKey(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold">{(promotions?.packages ?? []).map((pkg) => <option key={pkg.key} value={pkg.key} disabled={!pkg.active || pkg.price <= 0}>{pkg.title} — {pkg.price > 0 ? money(pkg.price) : "قیمت‌گذاری نشده"}</option>)}</select></label>
              </div>
              {!promotions?.pricingConfigured ? <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-black leading-6 text-amber-800">زیرساخت Promotion فعال است، اما قیمت تجاری هنوز عمداً تنظیم نشده؛ تا تعیین قیمت واقعی خریدی انجام نمی‌شود.</p> : null}
              {!promotions?.canPurchase ? <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-black leading-6 text-slate-600">برای خرید Promotion باید در Workspace فعال نقش Owner، Admin یا Finance داشته باشی.</p> : null}
              <button type="button" disabled={actionBusy || !promotions?.canPurchase || !promotions?.pricingConfigured || !productId || !packageKey} onClick={() => void createPromotion()} className="mt-4 h-11 w-full rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-50">{actionBusy ? "در حال آماده‌سازی…" : "ساخت سفارش و ادامه به پرداخت"}</button>
            </div>
            <div className="rounded-[28px] border border-violet-100 bg-white p-5"><h3 className="font-black">سفارش‌های اخیر</h3><div className="mt-3 space-y-2">{(promotions?.orders ?? []).length ? promotions!.orders.slice(0, 8).map((order) => <div key={order.id} className="rounded-2xl bg-slate-50 p-3 text-xs font-bold"><div className="flex justify-between gap-2"><span>{order.product.title}</span><span className="text-violet-700">{money(order.price)}</span></div><p className="mt-1 text-slate-400">{order.package.title} · {order.status}</p></div>) : <p className="text-xs font-bold text-slate-400">هنوز سفارشی ثبت نشده است.</p>}</div></div>
          </section>
        ) : null}

        {view === "pro" ? (
          <section className="mt-5 space-y-4">
            {subscriptions?.current ? (
              <div className="rounded-[28px] border border-emerald-100 bg-emerald-50/60 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-black text-emerald-700">
                      {subscriptions.current.accessSource === "gift"
                        ? "رواج پلاس هدیه"
                        : subscriptions.current.accessSource === "paid"
                          ? "رواج پلاس پرداخت‌شده"
                          : "اشتراک فعال"}
                    </p>
                    <h2 className="mt-1 text-lg font-black text-slate-950">{subscriptions.current.plan.name}</h2>
                    <p className="mt-1 text-xs font-bold text-slate-500">
                      اعتبار تا {faDate(subscriptions.current.currentPeriodEnd)}
                    </p>
                  </div>
                  {subscriptions.current.accessSource === "paid" ? (
                    <span className="rounded-xl bg-white px-3 py-2 text-xs font-black text-slate-600">
                      تمدید به‌صورت دستی انجام می‌شود
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

            {subscriptions?.upcoming ? (
              <div className="rounded-[24px] border border-violet-100 bg-violet-50/60 p-4">
                <p className="text-xs font-black text-violet-800">دورهٔ خریداری‌شدهٔ بعدی</p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-600">
                  از {faDate(subscriptions.upcoming.currentPeriodStart)} تا {faDate(subscriptions.upcoming.currentPeriodEnd)} فعال می‌شود؛
                  اعتبار فعلی تا آن زمان حفظ می‌شود.
                </p>
              </div>
            ) : null}

            {entitlements ? (
              <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-violet-700">مصرف و سقف‌های پلن</p>
                    <h2 className="mt-1 text-lg font-black text-slate-950">{entitlements.plan.name}</h2>
                  </div>
                  {entitlements.plan.key !== "pro" ? (
                    <span className="rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700">با Plus سقف‌های بالاتر فعال می‌شود</span>
                  ) : null}
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <UsageMeter
                    label="اعضای مدیریتی و دعوت‌های رزروشده"
                    value={`${entitlements.usage.managingMembers.used.toLocaleString("fa-IR")} از ${entitlements.usage.managingMembers.limit.toLocaleString("fa-IR")}`}
                    percent={usagePercent(entitlements.usage.managingMembers.used, entitlements.usage.managingMembers.limit)}
                  />
                  <UsageMeter
                    label="فضای ذخیره‌سازی Workspace"
                    value={`${formatBytes(entitlements.usage.storageBytes.used)} از ${formatBytes(entitlements.usage.storageBytes.limit)}`}
                    percent={usagePercent(entitlements.usage.storageBytes.used, entitlements.usage.storageBytes.limit)}
                  />
                  <UsageMeter
                    label="تصویر در گالری هر محصول"
                    value={`تا ${entitlements.limits.productGalleryImages.toLocaleString("fa-IR")} تصویر`}
                    percent={0}
                    informational
                  />
                  <UsageMeter
                    label="تاریخچه تحلیل"
                    value={`تا ${entitlements.limits.analyticsHistoryDays.toLocaleString("fa-IR")} روز`}
                    percent={0}
                    informational
                  />
                  <UsageMeter
                    label="فرم بازخورد فعال"
                    value={`تا ${entitlements.limits.activeFeedbackFormsPerEntity.toLocaleString("fa-IR")} برای هر محصول`}
                    percent={0}
                    informational
                  />
                  <UsageMeter
                    label="هشدار عملکرد فعال"
                    value={`تا ${entitlements.limits.activePerformanceAlertRules.toLocaleString("fa-IR")} قانون`}
                    percent={0}
                    informational
                  />
                  <UsageMeter
                    label="پیشنهاد ویژه فعال"
                    value={`تا ${entitlements.limits.activeSpecialOffersPerProduct.toLocaleString("fa-IR")} برای هر محصول`}
                    percent={0}
                    informational
                  />
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              {(subscriptions?.plans ?? []).map((plan) => {
                const entitlements = listEntitlements(plan.entitlements);
                const canBuyPlus = plan.key === "pro"
                  && plan.active
                  && plan.monthlyPrice > 0
                  && Boolean(subscriptions?.canPurchase)
                  && Boolean(subscriptions?.pricingConfigured)
                  && Boolean(subscriptions?.salesEnabled);
                return (
                  <article key={plan.id} className="rounded-[28px] border border-violet-100 bg-white p-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-black">{plan.name}</h2>
                      {plan.key === "pro" ? <Sparkles className="h-5 w-5 text-violet-700" /> : null}
                    </div>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                      {plan.description || "امکانات متناسب با مرحله رشد فضای کاری"}
                    </p>
                    <div className="mt-4 space-y-2">
                      {entitlements.slice(0, 8).map((key) => (
                        <p key={key} className="flex items-center gap-2 text-xs font-bold text-slate-600">
                          <Check className="h-4 w-4 text-emerald-600" />
                          {entitlementLabels[key] || key}
                        </p>
                      ))}
                    </div>
                    {plan.key !== "free" ? (
                      <a
                        aria-disabled={!canBuyPlus}
                        href={canBuyPlus ? `/payment/gateway?purpose=subscription_payment&plan=${encodeURIComponent(plan.key)}&cycle=monthly` : undefined}
                        className="mt-5 block rounded-xl bg-violet-700 px-3 py-3 text-center text-xs font-black text-white no-underline aria-disabled:pointer-events-none aria-disabled:opacity-40"
                      >
                        خرید / تمدید یک‌ماهه
                        <br />
                        {plan.monthlyPrice > 0 ? money(plan.monthlyPrice) : "قیمت هنوز تنظیم نشده"}
                      </a>
                    ) : (
                      <div className="mt-5 rounded-xl bg-slate-50 p-3 text-center text-xs font-black text-slate-600">
                        پلن پایهٔ همهٔ فضاهای کاری
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {(subscriptions?.billingHistory?.length ?? 0) > 0 ? (
              <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                <h2 className="font-black text-slate-950">تاریخچه پرداخت و دوره‌های Plus</h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">دوره‌ها در سطح Workspace ثبت می‌شوند؛ خرید دورهٔ بعد اعتبار دورهٔ فعلی را از بین نمی‌برد.</p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[660px] text-right text-xs">
                    <thead className="text-slate-400">
                      <tr><th className="pb-3">تاریخ پرداخت</th><th className="pb-3">مبلغ</th><th className="pb-3">دوره</th><th className="pb-3">وضعیت</th><th className="pb-3">کد سفارش</th></tr>
                    </thead>
                    <tbody>
                      {subscriptions!.billingHistory.map((row) => (
                        <tr key={row.id} className="border-t border-slate-100 text-slate-700">
                          <td className="py-3 font-bold">{faDate(row.payment.createdAt)}</td>
                          <td className="py-3 font-black">{money(row.payment.amount)}</td>
                          <td className="py-3 font-bold">{faDate(row.periodStart)} تا {faDate(row.periodEnd)}</td>
                          <td className="py-3 font-bold">{row.payment.status}</td>
                          <td className="py-3 font-mono text-[11px]" dir="ltr">{row.payment.orderCode}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
            {!subscriptions?.canViewBillingHistory ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs font-black leading-6 text-slate-600">
                جزئیات مالی و کدهای سفارش فقط برای Owner، Admin یا Finance این Workspace نمایش داده می‌شود.
              </div>
            ) : null}

            {!subscriptions?.salesEnabled ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
                فروش رواج پلاس هنوز برای این محیط فعال نشده است. تا تعیین قیمت واقعی و فعال‌سازی عملیاتی، خرید جدید بسته می‌ماند.
              </div>
            ) : !subscriptions?.pricingConfigured ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
                قیمت ماهانهٔ رواج پلاس هنوز تنظیم نشده است؛ مبلغ فرضی ثبت نمی‌شود.
              </div>
            ) : null}
          </section>
        ) : null}

        {view === "insights" ? (
          <section className="mt-5">
            <div className="rounded-[28px] border border-violet-100 bg-white p-5">
              <div className="flex items-center gap-2">
                <BriefcaseBusiness className="h-5 w-5 text-violet-700" />
                <h2 className="font-black">گزارش‌های قبلاً خریداری‌شده</h2>
              </div>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                فروش جدید گزارش‌های B2B در برنامهٔ فعلی رواج متوقف است. دسترسی خریدهای قبلی حفظ می‌شود.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {(insights?.purchases ?? []).length ? insights!.purchases.map((purchase) => (
                  <article key={purchase.id} className="rounded-2xl border border-slate-100 p-4">
                    <h3 className="font-black">{purchase.insightProduct.title}</h3>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                      {purchase.insightProduct.description || "گزارش تجمیعی بازار رواج"}
                    </p>
                    <Link
                      href={`/me/revenue/insights/${encodeURIComponent(purchase.insightProduct.slug)}`}
                      className="mt-3 inline-flex rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 no-underline"
                    >
                      مشاهده گزارش
                    </Link>
                  </article>
                )) : (
                  <p className="text-xs font-bold text-slate-400">خرید قبلی برای این فضای کاری وجود ندارد.</p>
                )}
              </div>
            </div>
          </section>
        ) : null}

      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="rounded-[24px] border border-violet-100 bg-white p-4"><p className="text-[11px] font-black text-slate-400">{label}</p><p className="mt-2 text-lg font-black text-slate-950">{value}</p></article>;
}

function UsageMeter({ label, value, percent, informational = false }: { label: string; value: string; percent: number; informational?: boolean }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-black text-slate-700">{label}</p>
        <span className="text-[11px] font-black text-violet-700">{value}</span>
      </div>
      {!informational ? (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-violet-600 transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      ) : null}
    </div>
  );
}
