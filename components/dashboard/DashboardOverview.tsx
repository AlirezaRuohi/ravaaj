"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Box,
  CheckCircle2,
  Clock3,
  HardDrive,
  Inbox,
  Loader2,
  Plus,
  Rocket,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { fetchDashboardJson } from "@/lib/dashboard/client-request";

type OverviewPayload = {
  ok: true;
  workspace: {
    id: string;
    type: "personal" | "organization";
    role: string;
    displayName: string;
    image: string | null;
    plusBadge: boolean;
    profileHref: string | null;
    canManageContent: boolean;
  };
  content: {
    metrics: {
      publishedProducts: number;
      pendingReviewProducts: number;
      needsActionProducts: number;
    };
    actions: Array<{
      id: string;
      kind: "draft" | "review-change" | "rejected" | "paused" | "feedback";
      title: string;
      detail: string;
      href: string;
    }>;
    products: Array<{
      slug: string;
      title: string;
      icon: string;
      status: string;
      rawStatus: string;
      stage: string | null;
      updatedAt: string;
      supportCount: number | null;
      galleryImagesUsed: number;
      activeSpecialOffers: number | null;
      publicHref: string | null;
      manageHref: string;
      analyticsHref: string;
      growthHref: string;
    }>;
    partialErrors: {
      feedback: string | null;
      support: string | null;
      offers: string | null;
    };
  } | null;
  contentError: string | null;
  plan:
    | {
        ok: true;
        key: string;
        name: string;
        isPlus: boolean;
        usage: {
          managingMembers: {
            active: number;
            pendingInvites: number;
            used: number;
            limit: number;
          };
          storageBytes: { used: number; limit: number };
          productGalleryImages: { limit: number };
          specialOffers: { limit: number };
          analyticsHistoryDays: { limit: number };
        };
      }
    | { ok: false; message: string };
};

function fa(value: number) {
  return value.toLocaleString("fa-IR");
}

function formatBytes(value: number) {
  const safe = Math.max(0, value);
  if (safe >= 1024 ** 3) {
    return (safe / 1024 ** 3).toLocaleString("fa-IR", { maximumFractionDigits: 1 }) + " GiB";
  }
  return (safe / 1024 ** 2).toLocaleString("fa-IR", { maximumFractionDigits: 0 }) + " MiB";
}

function faDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "زمان نامشخص";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

function withWorkspace(href: string, workspaceId: string) {
  const url = new URL(href, "https://ravaj.local");
  url.searchParams.set("workspace", workspaceId);
  return url.pathname + url.search;
}

function navigateDashboard(href: string, event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  window.history.pushState(null, "", href);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "auto" });
}

function OverviewSkeleton() {
  return (
    <div className="space-y-5" aria-label="در حال بارگذاری نمای کلی">
      <div className="h-40 animate-pulse rounded-[2rem] bg-violet-100/60" />
      <div className="grid gap-3 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-32 animate-pulse rounded-[1.6rem] bg-slate-100" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="h-[360px] animate-pulse rounded-[2rem] bg-slate-100" />
        <div className="h-[360px] animate-pulse rounded-[2rem] bg-slate-100" />
      </div>
    </div>
  );
}

export function DashboardOverview() {
  const searchParams = useSearchParams();
  const requestedWorkspaceId = searchParams.get("workspace")?.trim() || "";
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [selectedProductSlug, setSelectedProductSlug] = useState("");

  useEffect(() => {
    let active = true;
    const cancelReset = scheduleEffectTask(() => {
      setData(null);
      setError("");
    });

    const query = requestedWorkspaceId
      ? "?workspaceId=" + encodeURIComponent(requestedWorkspaceId)
      : "";

    fetchDashboardJson<OverviewPayload>("/api/me/dashboard-overview" + query)
      .then((payload) => {
        if (!active) return;
        setData(payload);
      })
      .catch((fetchError) => {
        if (!active) return;
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "نمای کلی دریافت نشد. دوباره تلاش کن.",
        );
      });

    return () => {
      active = false;
      cancelReset();
    };
  }, [requestedWorkspaceId, retryKey]);

  const metrics = useMemo(() => {
    if (!data?.content) return [];
    const workspaceId = data.workspace.id;
    return [
      {
        label: "محصولات منتشرشده",
        value: data.content.metrics.publishedProducts,
        detail: "محصول عمومی این هویت",
        icon: CheckCircle2,
        href: withWorkspace("/me?view=products&tab=live", workspaceId),
      },
      {
        label: "در انتظار بررسی",
        value: data.content.metrics.pendingReviewProducts,
        detail: "محصول در صف بازبینی",
        icon: Clock3,
        href: withWorkspace("/me?view=products&tab=review", workspaceId),
      },
      {
        label: "نیازمند اقدام",
        value: data.content.metrics.needsActionProducts,
        detail: "پیش‌نویس یا مورد نیازمند رسیدگی",
        icon: AlertCircle,
        href: withWorkspace("/me?view=products&tab=action", workspaceId),
      },
    ];
  }, [data]);

  if (error) {
    return (
      <section className="dashboard-card dashboard-panel-enter p-6 text-center">
        <AlertCircle className="mx-auto h-9 w-9 text-rose-500" />
        <h1 className="mt-3 text-lg font-black text-slate-900">نمای کلی بارگذاری نشد</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm font-bold leading-7 text-slate-500">{error}</p>
        <button
          type="button"
          onClick={() => setRetryKey((value) => value + 1)}
          className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800"
        >
          <Loader2 className="h-4 w-4" />
          تلاش دوباره
        </button>
      </section>
    );
  }

  if (!data) return <OverviewSkeleton />;

  const workspaceId = data.workspace.id;
  const content = data.content;
  const productSubmitHref = withWorkspace("/me?view=product-submit", workspaceId);
  const needSubmitHref = withWorkspace("/me?view=need-submit", workspaceId);
  const campaignSubmitHref = withWorkspace("/me?view=hamrahi-submit", workspaceId);
  const revenueHref = withWorkspace("/me/revenue?view=pro", workspaceId);
  const selectedProduct =
    content?.products.find((product) => product.slug === selectedProductSlug) ??
    content?.products[0] ??
    null;

  const quotaActions = data.plan.ok
    ? [
        data.plan.usage.storageBytes.limit > 0 &&
        data.plan.usage.storageBytes.used / data.plan.usage.storageBytes.limit >= 0.8
          ? {
              id: "storage",
              title: "فضای ذخیره‌سازی به سقف نزدیک است",
              detail:
                formatBytes(data.plan.usage.storageBytes.used) +
                " از " +
                formatBytes(data.plan.usage.storageBytes.limit) +
                " استفاده شده است.",
              href: revenueHref,
            }
          : null,
        data.plan.usage.managingMembers.limit > 0 &&
        data.plan.usage.managingMembers.used / data.plan.usage.managingMembers.limit >= 0.8
          ? {
              id: "members",
              title: "ظرفیت اعضای مدیریتی به سقف نزدیک است",
              detail:
                fa(data.plan.usage.managingMembers.used) +
                " از " +
                fa(data.plan.usage.managingMembers.limit) +
                " جایگاه استفاده یا رزرو شده است.",
              href: withWorkspace("/me/workspaces?view=members", workspaceId),
            }
          : null,
      ].filter(
        (item): item is { id: string; title: string; detail: string; href: string } =>
          Boolean(item),
      )
    : [];

  return (
    <div className="dashboard-panel-enter space-y-4">
      <section className="dashboard-card overflow-hidden p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <IdentityAvatar
              avatar={data.workspace.image}
              name={data.workspace.displayName}
              plusBadge={data.workspace.plusBadge}
              className="h-12 w-12 shrink-0 sm:h-[52px] sm:w-[52px]"
              avatarClassName="rounded-2xl"
            />
            <div className="min-w-0">
              <p className="text-xs font-black text-violet-700">نمای کلی</p>
              <h1 className="mt-1 truncate text-xl font-black text-slate-950 sm:text-2xl">
                {data.workspace.displayName}
              </h1>
              <p className="mt-1 text-xs font-bold text-slate-400">
                {data.workspace.type === "personal" ? "هویت شخصی" : "هویت مستقل"}
              </p>
            </div>
          </div>

          {data.workspace.canManageContent ? (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              <a
                href={productSubmitHref}
                onClick={(event) => navigateDashboard(productSubmitHref, event)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white no-underline shadow-[0_14px_32px_rgba(109,40,217,.20)] transition hover:bg-violet-800 sm:w-auto sm:px-5"
              >
                <Plus className="h-4 w-4" />
                ثبت محصول
              </a>
              <details className="relative w-full sm:w-auto">
                <summary className="inline-flex h-11 w-full cursor-pointer list-none items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50 sm:w-auto">
                  ثبت مورد دیگر
                  <ArrowLeft className="h-4 w-4 rotate-90" />
                </summary>
                <div className="absolute left-0 top-12 z-20 min-w-40 overflow-hidden rounded-2xl border border-violet-100 bg-white p-1.5 shadow-xl">
                  <a
                    href={needSubmitHref}
                    onClick={(event) => navigateDashboard(needSubmitHref, event)}
                    className="flex h-11 items-center gap-2 rounded-xl px-3 text-xs font-black text-slate-700 no-underline transition hover:bg-violet-50 hover:text-violet-700"
                  >
                    <Inbox className="h-4 w-4" />
                    ثبت نیاز
                  </a>
                  <a
                    href={campaignSubmitHref}
                    onClick={(event) => navigateDashboard(campaignSubmitHref, event)}
                    className="flex h-11 items-center gap-2 rounded-xl px-3 text-xs font-black text-slate-700 no-underline transition hover:bg-violet-50 hover:text-violet-700"
                  >
                    <Rocket className="h-4 w-4" />
                    ساخت همراهی
                  </a>
                </div>
              </details>
            </div>
          ) : null}
        </div>
      </section>

      <section className="dashboard-card p-3.5 sm:p-4">
        {data.plan.ok ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-black text-slate-900">
                  {data.plan.isPlus ? "رواج پلاس فعال" : "پلن رایگان"}
                </p>
                <p className="mt-1 text-[11px] font-bold text-slate-400">
                  پلن مؤثر این هویت: {data.plan.name}
                </p>
              </div>
            </div>
            <Link
              href={revenueHref}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 text-xs font-black text-violet-700 no-underline transition hover:bg-violet-100"
            >
              مدیریت رواج پلاس
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl bg-rose-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black text-rose-700">اطلاعات پلن در دسترس نیست</p>
              <p className="mt-1 text-[11px] font-bold leading-6 text-rose-500">{data.plan.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="h-11 rounded-2xl bg-white px-4 text-xs font-black text-rose-700 ring-1 ring-rose-100"
            >
              تلاش دوباره
            </button>
          </div>
        )}
      </section>

      {data.contentError ? (
        <section className="dashboard-card p-5">
          <div className="flex flex-col gap-3 rounded-2xl bg-rose-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-black text-rose-700">اطلاعات محتوای این هویت دریافت نشد</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-rose-500">{data.contentError}</p>
            </div>
            <button
              type="button"
              onClick={() => setRetryKey((value) => value + 1)}
              className="h-11 rounded-2xl bg-white px-4 text-xs font-black text-rose-700 ring-1 ring-rose-100"
            >
              تلاش دوباره
            </button>
          </div>
        </section>
      ) : content ? (
        <section className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <a
                key={metric.label}
                href={metric.href}
                onClick={(event) => navigateDashboard(metric.href, event)}
                className="group min-w-0 rounded-[1.35rem] bg-white p-3 text-right no-underline shadow-[0_8px_24px_rgba(15,23,42,.045)] ring-1 ring-slate-100/90 transition hover:ring-violet-100 hover:shadow-[0_12px_28px_rgba(76,29,149,.06)] sm:p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" />
                  </span>
                  <strong className="break-words text-xl font-black text-slate-950 sm:text-2xl [overflow-wrap:anywhere]">{fa(metric.value)}</strong>
                </div>
                <p className="mt-3 text-sm font-black text-slate-800">{metric.label}</p>
                <p className="mt-1 text-[11px] font-bold text-slate-400">{metric.detail}</p>
              </a>
            );
          })}
        </section>
      ) : (
        <section className="dashboard-card p-5">
          <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
            <div>
              <h2 className="text-sm font-black text-slate-800">مدیریت محتوای این هویت در سطح دسترسی تو نیست</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                عنوان‌ها و جزئیات خصوصی محصولات برای نقش فعلی نمایش داده نمی‌شوند.
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_328px]">
        <div className="space-y-4">
          {content ? (
            <>
              <section className="dashboard-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-950">نیاز به اقدام</h2>
                    <p className="mt-1 text-[11px] font-bold text-slate-400">
                      فقط کارهایی که الان برای این هویت قابل انجام‌اند.
                    </p>
                  </div>
                  <AlertCircle className="h-5 w-5 text-violet-500" />
                </div>

                {content.partialErrors.feedback ? (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800">
                    {content.partialErrors.feedback}
                  </div>
                ) : null}

                {content.actions.length === 0 && quotaActions.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-5 text-center">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500" />
                    <p className="mt-2 text-xs font-black text-emerald-700">فعلاً اقدام فوری برای این هویت نداری.</p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {content.actions.map((action) => (
                      <a
                        key={action.id}
                        href={action.href}
                        onClick={(event) => {
                          if (action.kind === "feedback") return;
                          navigateDashboard(action.href, event);
                        }}
                        className="flex items-start gap-3 rounded-2xl border border-violet-100 bg-white p-3.5 text-right no-underline transition hover:bg-violet-50/50"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600">
                          {action.kind === "feedback" ? (
                            <Inbox className="h-4 w-4" />
                          ) : action.kind === "review-change" || action.kind === "rejected" ? (
                            <AlertCircle className="h-4 w-4" />
                          ) : action.kind === "paused" ? (
                            <Clock3 className="h-4 w-4" />
                          ) : (
                            <Box className="h-4 w-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block text-xs font-black text-slate-800">{action.title}</strong>
                          <small className="mt-1 block text-[10px] font-bold leading-5 text-slate-400">{action.detail}</small>
                        </span>
                        <ArrowLeft className="mt-2 h-4 w-4 shrink-0 text-violet-400" />
                      </a>
                    ))}
                    {quotaActions.map((action) => (
                      <Link
                        key={action.id}
                        href={action.href}
                        className="flex items-start gap-3 rounded-2xl border border-orange-100 bg-orange-50/45 p-3.5 text-right no-underline transition hover:bg-orange-50"
                      >
                        <HardDrive className="mt-1 h-4 w-4 shrink-0 text-orange-500" />
                        <span className="min-w-0 flex-1">
                          <strong className="block text-xs font-black text-orange-800">{action.title}</strong>
                          <small className="mt-1 block text-[10px] font-bold leading-5 text-orange-600">{action.detail}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="dashboard-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-950">محصولات این فضا</h2>
                    <p className="mt-1 text-[11px] font-bold text-slate-400">
                      وضعیت انتشار، مرحله ساخت و آخرین تغییر محصولات همین هویت.
                    </p>
                  </div>
                  <a
                    href={withWorkspace("/me?view=products", workspaceId)}
                    onClick={(event) =>
                      navigateDashboard(withWorkspace("/me?view=products", workspaceId), event)
                    }
                    className="text-xs font-black text-violet-700 no-underline hover:underline"
                  >
                    همه محصولات
                  </a>
                </div>

                {content.products.length === 0 ? (
                  <div className="mt-4 rounded-[1.5rem] border border-dashed border-violet-200 bg-violet-50/40 p-7 text-center">
                    <Box className="mx-auto h-7 w-7 text-violet-400" />
                    <p className="mt-3 text-sm font-black text-slate-700">هنوز محصولی برای این هویت ثبت نشده است.</p>
                    {data.workspace.canManageContent ? (
                      <a
                        href={productSubmitHref}
                        onClick={(event) => navigateDashboard(productSubmitHref, event)}
                        className="mt-4 inline-flex h-10 items-center justify-center rounded-2xl bg-violet-700 px-4 text-xs font-black text-white no-underline"
                      >
                        ثبت اولین محصول
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {content.products.map((product) => (
                      <article
                        key={product.slug}
                        className="rounded-[1.4rem] border border-slate-100 bg-white p-4 shadow-sm"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            {product.icon ? (
                              <RuntimeImage
                                src={product.icon}
                                alt=""
                                className="h-11 w-11 shrink-0 rounded-2xl object-cover ring-1 ring-slate-100"
                              />
                            ) : (
                              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                                <Box className="h-5 w-5" />
                              </span>
                            )}
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-black text-slate-900">{product.title}</h3>
                              <p className="mt-1 text-[10px] font-bold text-slate-400">
                                {product.status}
                                {product.stage ? " · " + product.stage : ""}
                                {" · آخرین تغییر " + faDate(product.updatedAt)}
                              </p>
                              <p className="mt-1 text-[10px] font-black text-violet-600">
                                {product.supportCount === null
                                  ? "شمار حمایت نامشخص"
                                  : fa(product.supportCount) + " حمایت"}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <a
                              href={product.manageHref}
                              onClick={(event) => navigateDashboard(product.manageHref, event)}
                              className="inline-flex h-9 items-center justify-center rounded-xl bg-violet-50 px-3 text-[10px] font-black text-violet-700 no-underline"
                            >
                              مدیریت
                            </a>
                            <Link
                              href={product.analyticsHref}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-violet-100 px-3 text-[10px] font-black text-violet-700 no-underline"
                            >
                              <BarChart3 className="h-3.5 w-3.5" />
                              تحلیل
                            </Link>
                            <Link
                              href={product.growthHref}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-violet-100 px-3 text-[10px] font-black text-violet-700 no-underline"
                            >
                              <Rocket className="h-3.5 w-3.5" />
                              ابزارهای رشد
                            </Link>
                            {product.publicHref ? (
                              <Link
                                href={product.publicHref}
                                className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-100 px-3 text-[10px] font-black text-slate-600 no-underline"
                              >
                                مشاهده
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>

        <aside className="space-y-4">
          <section className="dashboard-card p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-violet-600" />
              <div>
                <h2 className="text-sm font-black text-slate-950">مصرف امکانات</h2>
                <p className="mt-1 text-[10px] font-bold text-slate-400">مصرف واقعی همین هویت و محصول انتخاب‌شده</p>
              </div>
            </div>

            {data.plan.ok ? (
              <div className="mt-4 space-y-4">
                <UsageRow
                  icon={HardDrive}
                  label="فضای ذخیره‌سازی"
                  value={formatBytes(data.plan.usage.storageBytes.used)}
                  limit={formatBytes(data.plan.usage.storageBytes.limit)}
                  used={data.plan.usage.storageBytes.used}
                  max={data.plan.usage.storageBytes.limit}
                />
                <UsageRow
                  icon={Users}
                  label="اعضای مدیریتی"
                  value={fa(data.plan.usage.managingMembers.used)}
                  limit={fa(data.plan.usage.managingMembers.limit)}
                  used={data.plan.usage.managingMembers.used}
                  max={data.plan.usage.managingMembers.limit}
                />

                {content && selectedProduct ? (
                  <div className="space-y-4 rounded-2xl border border-violet-100 bg-violet-50/35 p-3.5">
                    <label className="block text-[10px] font-black text-slate-500">
                      محصول برای مصرف محصولی
                      <select
                        value={selectedProduct.slug}
                        onChange={(event) => setSelectedProductSlug(event.target.value)}
                        className="mt-2 h-10 w-full rounded-xl border border-violet-100 bg-white px-3 text-xs font-black text-slate-700 outline-none focus:border-violet-300"
                      >
                        {content.products.map((product) => (
                          <option key={product.slug} value={product.slug}>
                            {product.title}
                          </option>
                        ))}
                      </select>
                    </label>

                    <UsageRow
                      icon={Box}
                      label="گالری محصول"
                      value={fa(selectedProduct.galleryImagesUsed)}
                      limit={fa(data.plan.usage.productGalleryImages.limit)}
                      used={selectedProduct.galleryImagesUsed}
                      max={data.plan.usage.productGalleryImages.limit}
                    />

                    {selectedProduct.activeSpecialOffers === null ? (
                      <div className="rounded-xl bg-amber-50 p-3 text-[10px] font-bold leading-5 text-amber-700">
                        {content.partialErrors.offers ?? "مصرف پیشنهادهای ویژه دریافت نشد."}
                      </div>
                    ) : (
                      <UsageRow
                        icon={Rocket}
                        label="پیشنهاد ویژه فعال"
                        value={fa(selectedProduct.activeSpecialOffers)}
                        limit={fa(data.plan.usage.specialOffers.limit)}
                        used={selectedProduct.activeSpecialOffers}
                        max={data.plan.usage.specialOffers.limit}
                      />
                    )}

                    <Link
                      href={selectedProduct.growthHref}
                      className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-white px-3 text-[10px] font-black text-violet-700 no-underline ring-1 ring-violet-100 transition hover:bg-violet-50"
                    >
                      مدیریت ابزارهای رشد این محصول
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : content && content.products.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 p-3 text-[10px] font-bold leading-5 text-slate-500">
                    برای نمایش مصرف گالری و پیشنهاد ویژه، ابتدا یک محصول ثبت کن.
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl bg-rose-50 p-4 text-xs font-bold leading-6 text-rose-600">
                مصرف امکانات به‌دلیل خطای همین بخش نمایش داده نشد.
              </div>
            )}

            <Link
              href={revenueHref}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white text-xs font-black text-violet-700 no-underline transition hover:bg-violet-50"
            >
              مدیریت پلن و امکانات
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </section>
        </aside>
      </section>
    </div>
  );
}

function UsageRow({
  icon: Icon,
  label,
  value,
  limit,
  used,
  max,
}: {
  icon: typeof HardDrive;
  label: string;
  value: string;
  limit: string;
  used: number;
  max: number;
}) {
  const percent = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-violet-500" />
          <span className="text-[11px] font-black text-slate-700">{label}</span>
        </div>
        <span className="text-[10px] font-bold text-slate-400">
          {value} از {limit}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-violet-50">
        <div
          className="h-full rounded-full bg-violet-600 transition-[width]"
          style={{ width: percent + "%" }}
        />
      </div>
    </div>
  );
}
