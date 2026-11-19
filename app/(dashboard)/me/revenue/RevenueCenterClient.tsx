"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BarChart3,
  BriefcaseBusiness,
  Check,
  Clock3,
  Loader2,
  ReceiptText,
  Rocket,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type View = "overview" | "promotions" | "pro" | "insights";
type SectionKey = "overview" | "promotions" | "subscriptions" | "insights" | "entitlements";
type SectionError = { message: string; status: number | null } | null;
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
type OverviewResponse = {
  ok: true;
  workspace: WorkspaceSummary;
  role: string;
  metrics: RevenueMetrics;
};

type PromotionPackage = {
  id: string;
  key: string;
  title: string;
  description?: string | null;
  price: number;
  active: boolean;
  durationDays: number;
  placement: string;
};
type PromotionProduct = {
  id: string;
  slug: string;
  title: string;
  status: string;
  coverImage?: string | null;
};
type PromotionOrder = {
  id: string;
  price: number;
  status: string;
  product: { slug: string; title: string };
  package: { title: string; placement: string; durationDays: number };
};
type PromotionsResponse = {
  ok: true;
  workspaceId: string;
  canPurchase: boolean;
  pricingConfigured: boolean;
  packages: PromotionPackage[];
  products: PromotionProduct[];
  orders: PromotionOrder[];
};

type PlanLimits = {
  analyticsHistoryDays: number;
  productGalleryImages: number;
  workspaceStorageBytes: number;
  managingMembers: number;
  activeFeedbackFormsPerEntity: number;
  activePerformanceAlertRules: number;
  activeSpecialOffersPerProduct: number;
};
type PlanCatalogRow = {
  key: "free" | "pro";
  name: string;
  description: string | null;
  active: boolean;
  monthlyPrice: number | null;
  currency: string;
  billingCycle: "monthly" | null;
  saleAllowed: boolean;
  features: string[];
  limits: PlanLimits;
};
type EntitlementsResponse = {
  ok: true;
  workspace: WorkspaceSummary;
  role: string;
  canManageContent: boolean;
  canManageFinance: boolean;
  plan: { key: string; name: string };
  limits: PlanLimits;
  usage: {
    managingMembers: { active: number; pendingInvites: number; used: number; limit: number };
    storageBytes: { used: number; limit: number };
    productGalleryImages: { limit: number };
    specialOffers: { limit: number };
    analyticsHistoryDays: { limit: number };
  };
  catalog: PlanCatalogRow[];
};

type SubscriptionRow = {
  id: string;
  status: string;
  accessSource: string;
  billingCycle: "monthly" | "yearly";
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  plan: { key: string; name: string };
};
type BillingHistoryRow = {
  id: string;
  periodStart: string;
  periodEnd: string;
  subscription: { id: string; accessSource: string; plan: { key: string; name: string } };
  payment: {
    orderCode: string;
    amount: number;
    status: string;
    gatewayRef: string | null;
    createdAt: string;
  };
};
type GiftReviewRow = {
  id: string;
  status: string;
  reason: string | null;
  eligibleAt: string;
  startsAt: string;
  endsAt: string;
};
type SubscriptionsResponse = {
  ok: true;
  workspaceId: string;
  role: string;
  state: "free" | "active_plus" | "active_gift" | "future_period" | "gift_review" | "expired";
  current: SubscriptionRow | null;
  upcoming: SubscriptionRow | null;
  lastEnded: SubscriptionRow | null;
  giftReview: GiftReviewRow[];
  sale: {
    enabled: boolean;
    pricingConfigured: boolean;
    ready: boolean;
    monthlyPrice: number | null;
    currency: string;
    billingCycle: "monthly";
  };
  billingHistory: BillingHistoryRow[];
};

type InsightProduct = {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  price: number;
  status: string;
};
type InsightPurchase = {
  id: string;
  insightProductId: string;
  accessExpiresAt?: string | null;
  insightProduct: InsightProduct;
};
type InsightsResponse = {
  ok: true;
  workspaceId: string;
  eligible: boolean;
  canPurchase: boolean;
  products: InsightProduct[];
  purchases: InsightPurchase[];
};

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

const initialLoading: Record<SectionKey, boolean> = {
  overview: true,
  promotions: true,
  subscriptions: true,
  insights: true,
  entitlements: true,
};

const initialErrors: Record<SectionKey, SectionError> = {
  overview: null,
  promotions: null,
  subscriptions: null,
  insights: null,
  entitlements: null,
};

class ApiRequestError extends Error {
  constructor(message: string, readonly status: number | null) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function money(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return `${n.toLocaleString("fa-IR")} تومان`;
}

function faDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

function formatBytes(value: number) {
  const safe = Math.max(0, value);
  if (safe >= 1024 ** 3) {
    return `${(safe / 1024 ** 3).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} GiB`;
  }
  return `${(safe / 1024 ** 2).toLocaleString("fa-IR", { maximumFractionDigits: 0 })} MiB`;
}

function usagePercent(used: number, limit: number) {
  if (limit <= 0) return used > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

function apiHref(path: string, workspaceId: string) {
  if (!workspaceId) return path;
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("workspaceId", workspaceId);
  return `${pathname}?${params.toString()}`;
}

function shellHref(path: string, workspaceId: string) {
  if (!workspaceId) return path;
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("workspace", workspaceId);
  return `${pathname}?${params.toString()}`;
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    signal,
  });
  const data = await res.json().catch(() => ({})) as { message?: string } & Partial<T>;
  if (!res.ok) {
    throw new ApiRequestError(data.message || "دریافت اطلاعات ناموفق بود.", res.status);
  }
  return data as T;
}

function financialRoleMessage(error: SectionError) {
  if (error?.status === 403) {
    return "جزئیات مالی این هویت فقط برای Owner، Admin یا Finance قابل مشاهده و مدیریت است.";
  }
  return error?.message || "اطلاعات مالی دریافت نشد.";
}

export default function RevenueCenterClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.toString();
  const workspaceId = searchParams.get("workspace")?.trim() || "";
  const requestedView = searchParams.get("view");
  const view: View =
    requestedView === "promotions" || requestedView === "pro" || requestedView === "insights"
      ? requestedView
      : "overview";

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [promotions, setPromotions] = useState<PromotionsResponse | null>(null);
  const [subscriptions, setSubscriptions] = useState<SubscriptionsResponse | null>(null);
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [entitlements, setEntitlements] = useState<EntitlementsResponse | null>(null);
  const [loading, setLoading] = useState<Record<SectionKey, boolean>>(initialLoading);
  const [errors, setErrors] = useState<Record<SectionKey, SectionError>>(initialErrors);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [productId, setProductId] = useState("");
  const [packageKey, setPackageKey] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const loadIdRef = useRef(0);

  const retryAll = () => setReloadKey((value) => value + 1);

  const selectView = (next: View) => {
    const params = new URLSearchParams(searchQuery);
    params.set("view", next);
    if (workspaceId) params.set("workspace", workspaceId);
    router.push(`/me/revenue?${params.toString()}`);
  };

  useEffect(() => {
    const loadId = ++loadIdRef.current;
    const controller = new AbortController();
    const cancel = scheduleEffectTask(async () => {
      setOverview(null);
      setPromotions(null);
      setSubscriptions(null);
      setInsights(null);
      setEntitlements(null);
      setErrors(initialErrors);
      setLoading(initialLoading);
      setActionMessage("");
      setProductId("");
      setPackageKey("");

      const endpoints: Array<{
        key: SectionKey;
        url: string;
        apply: (value: unknown) => void;
      }> = [
        {
          key: "overview",
          url: apiHref("/api/me/revenue/overview", workspaceId),
          apply: (value) => setOverview(value as OverviewResponse),
        },
        {
          key: "promotions",
          url: apiHref("/api/me/revenue/promotions", workspaceId),
          apply: (value) => {
            const next = value as PromotionsResponse;
            setPromotions(next);
            setProductId(next.products[0]?.id || "");
            setPackageKey(
              next.packages.find((item) => item.active && item.price > 0)?.key
                || next.packages[0]?.key
                || "",
            );
          },
        },
        {
          key: "subscriptions",
          url: apiHref("/api/me/revenue/subscriptions", workspaceId),
          apply: (value) => setSubscriptions(value as SubscriptionsResponse),
        },
        {
          key: "insights",
          url: apiHref("/api/me/revenue/insights", workspaceId),
          apply: (value) => setInsights(value as InsightsResponse),
        },
        {
          key: "entitlements",
          url: apiHref("/api/me/revenue/entitlements", workspaceId),
          apply: (value) => setEntitlements(value as EntitlementsResponse),
        },
      ];

      await Promise.all(
        endpoints.map(async ({ key, url, apply }) => {
          try {
            const value = await getJson<unknown>(url, controller.signal);
            if (controller.signal.aborted || loadIdRef.current !== loadId) return;
            apply(value);
            setErrors((current) => ({ ...current, [key]: null }));
          } catch (error) {
            if (controller.signal.aborted || loadIdRef.current !== loadId) return;
            const failure = error instanceof ApiRequestError
              ? { message: error.message, status: error.status }
              : {
                  message: error instanceof Error ? error.message : "دریافت اطلاعات ناموفق بود.",
                  status: null,
                };
            setErrors((current) => ({ ...current, [key]: failure }));
          } finally {
            if (!controller.signal.aborted && loadIdRef.current === loadId) {
              setLoading((current) => ({ ...current, [key]: false }));
            }
          }
        }),
      );
    });

    return () => {
      cancel();
      controller.abort();
      loadIdRef.current += 1;
    };
  }, [workspaceId, reloadKey]);

  async function createPromotion() {
    if (!productId || !packageKey || actionBusy) return;
    setActionBusy(true);
    setActionMessage("");
    try {
      const res = await fetch(apiHref("/api/me/revenue/promotions", workspaceId), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, packageKey }),
      });
      const data = await res.json().catch(() => ({})) as {
        message?: string;
        checkoutHref?: string;
      };
      if (!res.ok || (data as { ok?: boolean }).ok === false) throw new Error(data.message || "ساخت سفارش ناموفق بود.");
      if (data.checkoutHref) {
        showDashboardToast({ type: "info", title: "انتقال به پرداخت", description: "سفارش ثبت شده؛ پرداخت هنوز تأیید نشده است." });
        window.location.href = data.checkoutHref;
        return;
      }
      throw new Error("مسیر پرداخت از سرور دریافت نشد.");
    } catch (error) {
      const reason = error instanceof Error ? error.message : "ساخت سفارش ناموفق بود.";
      setActionMessage(reason);
      showDashboardToast({ type: "error", title: "شروع سفارش ناموفق بود", description: reason });
      setActionBusy(false);
    }
  }

  const workspace = entitlements?.workspace ?? overview?.workspace ?? null;
  const plusPlan = entitlements?.catalog.find((plan) => plan.key === "pro") ?? null;
  const currentIsPlus = entitlements?.plan.key === "pro";
  const canManageFinance = entitlements?.canManageFinance === true;
  const canBuyPlus = Boolean(
    plusPlan?.saleAllowed
    && plusPlan.monthlyPrice
    && canManageFinance,
  );
  const metrics = overview?.metrics;

  const tabs: Array<{ id: View; label: string; icon: typeof Rocket }> = [
    { id: "overview", label: "نمای کلی", icon: BarChart3 },
    { id: "promotions", label: "افزایش دیده‌شدن", icon: Rocket },
    { id: "pro", label: "رواج پلاس", icon: Sparkles },
    ...(insights?.purchases?.length
      ? [{ id: "insights" as const, label: "گزارش‌های قبلی", icon: BriefcaseBusiness }]
      : []),
  ];

  return (
    <main dir="rtl" className="w-full">
      <div className="w-full">
        <DashboardPageHeader
          eyebrow="مرکز رشد"
          title="رشد و درآمد"
          subtitle="خدمات رشد، رواج پلاس و وضعیت مالی هویت انتخاب‌شده."
          icon={BarChart3}
        />

        <div className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => selectView(id)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                view === id
                  ? "bg-violet-700 text-white"
                  : "border border-violet-100 bg-white text-slate-600"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <section className="mt-4 rounded-[24px] border border-violet-100 bg-white p-4">
          {loading.entitlements ? (
            <SectionSkeleton label="در حال دریافت هویت و پلن…" />
          ) : errors.entitlements ? (
            <SectionErrorCard
              title="پلن این هویت دریافت نشد"
              message={errors.entitlements.message}
              onRetry={retryAll}
            />
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-black text-slate-400">هویت انتخاب‌شده</p>
                <h2 className="mt-1 text-base font-black text-slate-950">
                  {workspace?.displayName || "—"}
                </h2>
                <p className="mt-1 text-xs font-bold text-slate-500">
                  پلن مؤثر: {entitlements?.plan.name || "—"}
                </p>
              </div>
              <Link
                href={shellHref("/me/workspaces?view=identity", workspaceId)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-violet-100 px-3 text-xs font-black text-violet-700 no-underline"
              >
                مدیریت هویت
              </Link>
            </div>
          )}
        </section>

        {actionMessage ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-black leading-6 text-amber-800">
            {actionMessage}
          </div>
        ) : null}

        {view === "overview" ? (
          <section className="mt-5 space-y-5">
            {loading.overview ? (
              <SectionSkeleton label="در حال دریافت نمای مالی…" />
            ) : errors.overview ? (
              <SectionErrorCard
                title={errors.overview.status === 403 ? "دسترسی مالی محدود است" : "نمای مالی دریافت نشد"}
                message={financialRoleMessage(errors.overview)}
                onRetry={retryAll}
              />
            ) : metrics ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Metric label="مبلغ جذب‌شده همراهی‌ها" value={money(metrics.hamrahiGmv)} />
                  <Metric label="کارمزد رواج در همراهی" value={money(metrics.hamrahiFeeRevenue)} />
                  <Metric label="در انتظار تسویه" value={money(metrics.pendingSettlement)} />
                  <Metric label="بازپرداخت" value={money(metrics.refundedAmount)} />
                  <Metric label="هزینه Promotion" value={money(metrics.promotionSpend)} />
                  <Metric label="هزینه اشتراک" value={money(metrics.subscriptionSpend)} />
                  <Metric label="خریدهای قبلی بینش بازار" value={money(metrics.b2bSpend)} />
                  <Metric label="سفارش Promotion" value={metrics.promotionOrders.toLocaleString("fa-IR")} />
                </div>
                <div className="rounded-[28px] border border-emerald-100 bg-emerald-50/60 p-5 text-sm font-bold leading-7 text-emerald-900">
                  <strong className="font-black">شفافیت مالی:</strong> مبلغ جذب‌شده همراهی (GMV)
                  درآمد رواج نیست. درآمد رواج فقط از کارمزد موفقیت و خرید خدمات رشد محاسبه می‌شود.
                </div>
              </>
            ) : null}
          </section>
        ) : null}

        {view === "promotions" ? (
          <section className="mt-5">
            {loading.promotions ? (
              <SectionSkeleton label="در حال دریافت Promotion…" />
            ) : errors.promotions ? (
              <SectionErrorCard
                title={errors.promotions.status === 403 ? "دسترسی مالی لازم است" : "Promotion دریافت نشد"}
                message={financialRoleMessage(errors.promotions)}
                onRetry={retryAll}
              />
            ) : promotions ? (
              <div className="grid gap-5 lg:grid-cols-[1fr_.9fr]">
                <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                  <div className="flex items-center gap-2">
                    <Rocket className="h-5 w-5 text-violet-700" />
                    <h2 className="font-black">افزایش دیده‌شدن محصول</h2>
                  </div>
                  <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                    Promotion سرویس جدا از رواج پلاس است و جای رتبه ارگانیک را نمی‌خرد.
                  </p>
                  <div className="mt-4 grid gap-3">
                    <label className="text-xs font-black text-slate-600">
                      محصول
                      <select
                        value={productId}
                        onChange={(event) => setProductId(event.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold"
                      >
                        {promotions.products.map((product) => (
                          <option key={product.id} value={product.id}>{product.title}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-black text-slate-600">
                      پکیج
                      <select
                        value={packageKey}
                        onChange={(event) => setPackageKey(event.target.value)}
                        className="mt-1 h-11 w-full rounded-xl border border-violet-100 bg-white px-3 text-sm font-bold"
                      >
                        {promotions.packages.map((pkg) => (
                          <option key={pkg.key} value={pkg.key} disabled={!pkg.active || pkg.price <= 0}>
                            {pkg.title} — {pkg.price > 0 ? money(pkg.price) : "قیمت‌گذاری نشده"}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {!promotions.pricingConfigured ? (
                    <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-black leading-6 text-amber-800">
                      قیمت تجاری Promotion هنوز تنظیم نشده؛ سفارش پرداختی ساخته نمی‌شود.
                    </p>
                  ) : null}
                  <button
                    type="button"
                    disabled={
                      actionBusy
                      || !promotions.canPurchase
                      || !promotions.pricingConfigured
                      || !productId
                      || !packageKey
                    }
                    onClick={() => void createPromotion()}
                    className="mt-4 h-11 w-full rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-50"
                  >
                    {actionBusy ? "در حال آماده‌سازی…" : "ساخت سفارش و ادامه به پرداخت"}
                  </button>
                </div>
                <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                  <h3 className="font-black">سفارش‌های اخیر Promotion</h3>
                  <div className="mt-3 space-y-2">
                    {promotions.orders.length ? promotions.orders.slice(0, 8).map((order) => (
                      <div key={order.id} className="rounded-2xl bg-slate-50 p-3 text-xs font-bold">
                        <div className="flex justify-between gap-2">
                          <span>{order.product.title}</span>
                          <span className="text-violet-700">{money(order.price)}</span>
                        </div>
                        <p className="mt-1 text-slate-400">{order.package.title} · {order.status}</p>
                      </div>
                    )) : (
                      <p className="text-xs font-bold text-slate-400">هنوز سفارشی ثبت نشده است.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {view === "pro" ? (
          <section className="mt-5 space-y-4">
            {loading.entitlements ? (
              <SectionSkeleton label="در حال دریافت امکانات پلن…" />
            ) : errors.entitlements ? (
              <SectionErrorCard
                title="امکانات پلن دریافت نشد"
                message={errors.entitlements.message}
                onRetry={retryAll}
              />
            ) : entitlements ? (
              <>
                <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-black text-violet-700">پلن و مصرف واقعی</p>
                      <h2 className="mt-1 text-lg font-black text-slate-950">{entitlements.plan.name}</h2>
                    </div>
                    {!entitlements.canManageFinance ? (
                      <span className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-black text-slate-600">
                        مدیریت مالی با Owner / Admin / Finance
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <UsageMeter
                      label="اعضای مدیریتی و دعوت‌های رزروشده"
                      value={`${entitlements.usage.managingMembers.used.toLocaleString("fa-IR")} از ${entitlements.usage.managingMembers.limit.toLocaleString("fa-IR")}`}
                      percent={usagePercent(
                        entitlements.usage.managingMembers.used,
                        entitlements.usage.managingMembers.limit,
                      )}
                    />
                    <UsageMeter
                      label="فضای ذخیره‌سازی Workspace"
                      value={`${formatBytes(entitlements.usage.storageBytes.used)} از ${formatBytes(entitlements.usage.storageBytes.limit)}`}
                      percent={usagePercent(
                        entitlements.usage.storageBytes.used,
                        entitlements.usage.storageBytes.limit,
                      )}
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

                <div className="grid gap-4 md:grid-cols-2">
                  {entitlements.catalog.map((plan) => (
                    <PlanCard
                      key={plan.key}
                      plan={plan}
                      currentPlanKey={entitlements.plan.key}
                      canManageFinance={entitlements.canManageFinance}
                      workspaceId={workspaceId || entitlements.workspace.id}
                    />
                  ))}
                </div>
              </>
            ) : null}

            {loading.subscriptions ? (
              <SectionSkeleton label="در حال دریافت دوره‌ها و رسیدها…" />
            ) : errors.subscriptions ? (
              <SectionErrorCard
                title={errors.subscriptions.status === 403 ? "مدیریت مالی در دسترس نقش فعلی نیست" : "دوره‌های اشتراک دریافت نشد"}
                message={financialRoleMessage(errors.subscriptions)}
                onRetry={retryAll}
                hideRetry={errors.subscriptions.status === 403}
              />
            ) : subscriptions ? (
              <>
                {subscriptions.current ? (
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
                        <h2 className="mt-1 text-lg font-black text-slate-950">
                          {subscriptions.current.plan.name}
                        </h2>
                        <p className="mt-1 text-xs font-bold text-slate-500">
                          دوره فعلی: {faDate(subscriptions.current.currentPeriodStart)} تا{" "}
                          {faDate(subscriptions.current.currentPeriodEnd)}
                        </p>
                      </div>
                      <span className="rounded-xl bg-white px-3 py-2 text-xs font-black text-slate-600">
                        {subscriptions.current.cancelAtPeriodEnd
                          ? "پایان دسترسی در انتهای این دوره ثبت شده"
                          : "تمدید خودکار فرض نمی‌شود"}
                      </span>
                    </div>
                  </div>
                ) : currentIsPlus ? (
                  <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 text-xs font-black leading-6 text-violet-800">
                    رواج پلاس برای این هویت مؤثر است؛ جزئیات دوره از مسیر مالی دریافت می‌شود.
                  </div>
                ) : null}

                {subscriptions.upcoming ? (
                  <div className="rounded-[24px] border border-violet-100 bg-violet-50/60 p-4">
                    <div className="flex items-center gap-2 text-violet-800">
                      <Clock3 className="h-4 w-4" />
                      <p className="text-xs font-black">دوره خریداری‌شده بعدی</p>
                    </div>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-600">
                      از {faDate(subscriptions.upcoming.currentPeriodStart)} تا{" "}
                      {faDate(subscriptions.upcoming.currentPeriodEnd)} فعال می‌شود؛ دوره فعلی کوتاه نمی‌شود.
                    </p>
                  </div>
                ) : null}

                {subscriptions.giftReview.length ? (
                  <div className="rounded-[24px] border border-amber-200 bg-amber-50 p-4">
                    <div className="flex items-center gap-2 text-amber-800">
                      <AlertCircle className="h-4 w-4" />
                      <p className="text-xs font-black">هدیه پلاس نیازمند بررسی است</p>
                    </div>
                    <p className="mt-1 text-xs font-bold leading-6 text-amber-800">
                      یک تعارض واقعی در اعطای هدیه ثبت شده است. تا بررسی، این وضعیت به‌عنوان Plus فعال نمایش داده نمی‌شود.
                    </p>
                  </div>
                ) : null}

                {!subscriptions.current && !currentIsPlus && subscriptions.lastEnded ? (
                  <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black text-slate-700">دوره قبلی رواج پلاس پایان یافته است</p>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                      پایان دوره: {faDate(subscriptions.lastEnded.currentPeriodEnd)}. داده‌ها و فایل‌های قبلی حذف نمی‌شوند؛
                      سقف‌های پلن فعلی فقط رشد جدید را محدود می‌کنند.
                    </p>
                  </div>
                ) : null}

                {subscriptions.billingHistory.length ? (
                  <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                    <div className="flex items-center gap-2">
                      <ReceiptText className="h-5 w-5 text-violet-700" />
                      <h2 className="font-black text-slate-950">رسیدها و تاریخچه دوره‌های Plus</h2>
                    </div>
                    <div className="mt-4 space-y-3 md:hidden">
                      {subscriptions.billingHistory.map((row) => (
                        <article key={row.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-black text-slate-400">مبلغ</p>
                              <p className="mt-1 text-sm font-black text-slate-900">{money(row.payment.amount)}</p>
                            </div>
                            <span className="rounded-xl bg-white px-2.5 py-1 text-[11px] font-black text-slate-600 ring-1 ring-slate-100">
                              {row.payment.status}
                            </span>
                          </div>
                          <dl className="mt-4 grid gap-3 text-xs">
                            <div className="flex items-start justify-between gap-4">
                              <dt className="shrink-0 font-bold text-slate-400">تاریخ پرداخت</dt>
                              <dd className="text-left font-black text-slate-700">{faDate(row.payment.createdAt)}</dd>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                              <dt className="shrink-0 font-bold text-slate-400">دوره</dt>
                              <dd className="text-left font-bold leading-6 text-slate-700">
                                {faDate(row.periodStart)} تا {faDate(row.periodEnd)}
                              </dd>
                            </div>
                            <div className="min-w-0">
                              <dt className="font-bold text-slate-400">کد سفارش</dt>
                              <dd className="mt-1 break-all rounded-xl bg-white px-3 py-2 font-mono text-[11px] font-bold text-slate-700 ring-1 ring-slate-100" dir="ltr">
                                {row.payment.orderCode}
                              </dd>
                            </div>
                          </dl>
                        </article>
                      ))}
                    </div>
                    <div className="mt-4 hidden overflow-x-auto md:block">
                      <table className="w-full min-w-[660px] text-right text-xs">
                        <thead className="text-slate-400">
                          <tr>
                            <th className="pb-3">تاریخ پرداخت</th>
                            <th className="pb-3">مبلغ</th>
                            <th className="pb-3">دوره</th>
                            <th className="pb-3">وضعیت</th>
                            <th className="pb-3">کد سفارش</th>
                          </tr>
                        </thead>
                        <tbody>
                          {subscriptions.billingHistory.map((row) => (
                            <tr key={row.id} className="border-t border-slate-100 text-slate-700">
                              <td className="py-3 font-bold">{faDate(row.payment.createdAt)}</td>
                              <td className="py-3 font-black">{money(row.payment.amount)}</td>
                              <td className="py-3 font-bold">
                                {faDate(row.periodStart)} تا {faDate(row.periodEnd)}
                              </td>
                              <td className="py-3 font-bold">{row.payment.status}</td>
                              <td className="py-3 font-mono text-[11px]" dir="ltr">{row.payment.orderCode}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </>
            ) : null}

            {entitlements && !entitlements.canManageFinance ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs font-black leading-6 text-slate-600">
                نقش فعلی می‌تواند امکانات و مصرف این هویت را ببیند، اما خرید، رسیدها و تاریخ دوره‌ها فقط از نقش مالی مدیریت می‌شوند.
              </div>
            ) : null}
          </section>
        ) : null}

        {view === "insights" ? (
          <section className="mt-5">
            {loading.insights ? (
              <SectionSkeleton label="در حال دریافت گزارش‌های قبلی…" />
            ) : errors.insights ? (
              <SectionErrorCard
                title={errors.insights.status === 403 ? "دسترسی مالی لازم است" : "گزارش‌ها دریافت نشد"}
                message={financialRoleMessage(errors.insights)}
                onRetry={retryAll}
              />
            ) : insights ? (
              <div className="rounded-[28px] border border-violet-100 bg-white p-5">
                <div className="flex items-center gap-2">
                  <BriefcaseBusiness className="h-5 w-5 text-violet-700" />
                  <h2 className="font-black">گزارش‌های قبلاً خریداری‌شده</h2>
                </div>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                  فروش جدید گزارش‌های B2B در برنامه فعلی رواج متوقف است. دسترسی خریدهای قبلی حفظ می‌شود.
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {insights.purchases.length ? insights.purchases.map((purchase) => (
                    <article key={purchase.id} className="rounded-2xl border border-slate-100 p-4">
                      <h3 className="font-black">{purchase.insightProduct.title}</h3>
                      <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                        {purchase.insightProduct.description || "گزارش تجمیعی بازار رواج"}
                      </p>
                      <Link
                        href={shellHref(
                          `/me/revenue/insights/${encodeURIComponent(purchase.insightProduct.slug)}`,
                          workspaceId,
                        )}
                        className="mt-3 inline-flex rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 no-underline"
                      >
                        مشاهده گزارش
                      </Link>
                    </article>
                  )) : (
                    <p className="text-xs font-bold text-slate-400">
                      خرید قبلی برای این هویت وجود ندارد.
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <div className="mt-6 rounded-2xl border border-violet-100 bg-violet-50/50 p-4 text-[11px] font-bold leading-6 text-slate-600">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
            <p>
              وضعیت Plus و نتیجه پرداخت همیشه از رکوردهای سرور خوانده می‌شود. پارامترهای URL یا بازگشت از درگاه به‌تنهایی دسترسی را فعال نمی‌کنند.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

function PlanCard({
  plan,
  currentPlanKey,
  canManageFinance,
  workspaceId,
}: {
  plan: PlanCatalogRow;
  currentPlanKey: string;
  canManageFinance: boolean;
  workspaceId: string;
}) {
  const isCurrent = plan.key === currentPlanKey;
  const isPlus = plan.key === "pro";
  const purchaseHref =
    isPlus && plan.saleAllowed && plan.monthlyPrice && canManageFinance
      ? `/payment/gateway?purpose=subscription_payment&plan=pro&cycle=monthly&workspace=${encodeURIComponent(workspaceId)}`
      : null;

  return (
    <article className={`rounded-[28px] border bg-white p-5 ${isCurrent ? "border-violet-300 ring-2 ring-violet-100" : "border-violet-100"}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">{plan.name}</h2>
          {isCurrent ? <p className="mt-1 text-[10px] font-black text-violet-700">پلن فعلی</p> : null}
        </div>
        {isPlus ? <Sparkles className="h-5 w-5 text-violet-700" /> : null}
      </div>
      <p className="mt-2 text-xs font-bold leading-6 text-slate-500">
        {plan.description || "امکانات پیاده‌سازی‌شده این پلن در رواج"}
      </p>

      <div className="mt-4 space-y-2">
        {plan.features
          .filter((key) => Object.prototype.hasOwnProperty.call(entitlementLabels, key))
          .map((key) => (
            <p key={key} className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <Check className="h-4 w-4 text-emerald-600" />
              {entitlementLabels[key]}
            </p>
          ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-500">
        <PlanLimit label="تحلیل" value={`${plan.limits.analyticsHistoryDays.toLocaleString("fa-IR")} روز`} />
        <PlanLimit label="گالری" value={`${plan.limits.productGalleryImages.toLocaleString("fa-IR")} تصویر`} />
        <PlanLimit label="اعضای مدیریتی" value={plan.limits.managingMembers.toLocaleString("fa-IR")} />
        <PlanLimit label="فضا" value={formatBytes(plan.limits.workspaceStorageBytes)} />
        <PlanLimit label="فرم بازخورد" value={plan.limits.activeFeedbackFormsPerEntity.toLocaleString("fa-IR")} />
        <PlanLimit label="هشدار" value={plan.limits.activePerformanceAlertRules.toLocaleString("fa-IR")} />
        <PlanLimit label="پیشنهاد ویژه" value={plan.limits.activeSpecialOffersPerProduct.toLocaleString("fa-IR")} />
      </div>

      {isPlus ? (
        purchaseHref ? (
          <a
            href={purchaseHref}
            className="mt-5 block rounded-xl bg-violet-700 px-3 py-3 text-center text-xs font-black text-white no-underline"
          >
            خرید / تمدید ماهانه
            <br />
            {money(plan.monthlyPrice)}
          </a>
        ) : !canManageFinance ? (
          <div className="mt-5 rounded-xl bg-slate-50 p-3 text-center text-xs font-black leading-6 text-slate-600">
            برای خرید یا تمدید، مسئول مالی این هویت باید اقدام کند.
          </div>
        ) : !plan.saleAllowed ? (
          <div className="mt-5 rounded-xl bg-amber-50 p-3 text-center text-xs font-black leading-6 text-amber-800">
            فروش جدید پلاس در این محیط آماده نیست؛ قیمت یا readiness سرور اجازه پرداخت نمی‌دهد.
          </div>
        ) : null
      ) : (
        <div className="mt-5 rounded-xl bg-slate-50 p-3 text-center text-xs font-black text-slate-600">
          پلن پایه همه هویت‌ها
        </div>
      )}
    </article>
  );
}

function PlanLimit({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2.5">
      <span className="block text-slate-400">{label}</span>
      <strong className="mt-1 block text-slate-700">{value}</strong>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-[24px] border border-violet-100 bg-white p-4">
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-black text-slate-950">{value}</p>
    </article>
  );
}

function UsageMeter({
  label,
  value,
  percent,
  informational = false,
}: {
  label: string;
  value: string;
  percent: number;
  informational?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-black text-slate-700">{label}</p>
        <span className="text-[11px] font-black text-violet-700">{value}</span>
      </div>
      {!informational ? (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-violet-600 transition-[width]"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function SectionSkeleton({ label }: { label: string }) {
  return (
    <div className="rounded-[24px] border border-violet-100 bg-white p-5">
      <div className="flex items-center gap-3 text-xs font-black text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
        {label}
      </div>
    </div>
  );
}

function SectionErrorCard({
  title,
  message,
  onRetry,
  hideRetry = false,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  hideRetry?: boolean;
}) {
  return (
    <div className="rounded-[24px] border border-rose-100 bg-rose-50/60 p-5">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-black text-rose-800">{title}</h3>
          <p className="mt-1 text-xs font-bold leading-6 text-rose-700">{message}</p>
        </div>
        {!hideRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 shrink-0 rounded-xl bg-white px-3 text-[11px] font-black text-rose-700 ring-1 ring-rose-100"
          >
            تلاش دوباره
          </button>
        ) : null}
      </div>
    </div>
  );
}
