"use client";

import Link from "next/link";
import { Activity, ArrowLeft, Eye, RefreshCw, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Button, Card } from "./AdminPrimitives";

type Coverage = "complete" | "partial" | "no_data";
type ViewsResponse = {
  summary: {
    lifetimeViews: number;
    todayViews: number;
    last30Views: number;
    uniqueVisitors30: number;
    sessions30: number;
    observedSignals: number;
  };
  metadata: {
    today: string;
    from: string;
    to: string;
    snapshotAt: string;
    todayCoverage: Coverage;
    last30Coverage: Coverage;
    lastEventReceivedAt: string | null;
    collectionHealth: { state: "healthy" | "degraded" | "unknown" };
  };
};

function formatCount(value: number) {
  return value.toLocaleString("fa-IR");
}

function coverageLabel(coverage: Coverage) {
  return coverage === "complete" ? "پوشش کامل" : coverage === "partial" ? "پوشش ناقص" : "بدون داده معتبر";
}

export function ProductViewsPanel({
  productId,
  lifetimeViews,
  analyticsEnabled,
}: {
  productId: string;
  lifetimeViews: number;
  analyticsEnabled: boolean;
}) {
  const [report, setReport] = useState<ViewsResponse | null>(null);
  const [loading, setLoading] = useState(analyticsEnabled);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!analyticsEnabled) return;
    const controller = new AbortController();
    fetch(`/api/admin/products/${encodeURIComponent(productId)}/analytics/views`, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          const messages: Record<number, string> = {
            401: "نشست مدیریت منقضی شده است. دوباره وارد شوید.",
            403: "مجوز مشاهده آمار بازدید ندارید.",
            404: "محصول مورد نظر پیدا نشد.",
            503: "گزارش Analytics در این محیط فعال نیست.",
          };
          throw new Error(messages[response.status] || "دریافت آمار بازدید ناموفق بود.");
        }
        return response.json() as Promise<ViewsResponse>;
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        setReport(payload);
        setError("");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "خطا در دریافت گزارش");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [analyticsEnabled, productId, refresh]);

  const currentLifetimeViews = report?.summary.lifetimeViews ?? lifetimeViews;
  const status = report?.metadata.last30Coverage;
  const items = report ? [
    { label: "بازدید امروز", value: report.summary.todayViews, coverage: report.metadata.todayCoverage, icon: Eye },
    { label: "بازدید ۳۰ روز کامل گذشته", value: report.summary.last30Views, coverage: status!, icon: Activity },
    { label: "بازدیدکننده یکتا در ۳۰ روز", value: report.summary.uniqueVisitors30, coverage: status!, icon: Users },
    { label: "نشست در ۳۰ روز", value: report.summary.sessions30, coverage: status!, icon: Activity },
  ] : [];

  return (
    <Card className="min-w-0 p-4 sm:p-5" aria-busy={loading}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-black text-slate-950 sm:text-base">آمار بازدید محصول</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
            بازدید تجمعی از زمان ثبت محصول: {formatCount(currentLifetimeViews)}
          </p>
          <p className="text-[11px] leading-5 text-slate-400">شمارنده تجمعی، سوابق سیستم قبلی را هم شامل می‌شود؛ آمار دوره‌ای بر اساس رویدادهای Analytics است.</p>
        </div>
        {analyticsEnabled ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              type="button"
              disabled={loading}
              onClick={() => { setLoading(true); setError(""); setRefresh((n) => n + 1); }}
            >
              <RefreshCw className="h-4 w-4" /> به‌روزرسانی
            </Button>
            <Link href={`/admin/products/${encodeURIComponent(productId)}/analytics`} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition-colors hover:bg-violet-800">
              گزارش کامل <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        ) : null}
      </div>

      {!analyticsEnabled ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold leading-6 text-slate-600" role="status">
          گزارش دوره‌ای بازدید در این محیط یا برای این سطح دسترسی فعال نیست. شمارنده تجمعی بالا همچنان قابل مشاهده است.
        </p>
      ) : null}

      {loading && !report ? <p className="mt-3 text-xs text-slate-500" role="status">در حال دریافت آمار واقعی…</p> : null}
      {error ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700" role="alert">{error}</p> : null}
      {report ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={status === "complete" ? "emerald" : status === "partial" ? "amber" : "slate"}>
              {coverageLabel(status!)}
            </Badge>
            <span className="text-[11px] font-bold text-slate-500">امروز و ۳۰ روز کامل گذشته، به وقت تهران</span>
            {report.metadata.collectionHealth.state === "degraded" ? (
              <Badge tone="rose">اختلال در ثبت رویداد</Badge>
            ) : report.metadata.collectionHealth.state === "unknown" ? (
              <Badge tone="amber">سلامت جمع آوری نامشخص</Badge>
            ) : null}
            {report.summary.observedSignals > 0 ? (
              <Badge tone="amber">{formatCount(report.summary.observedSignals)} رویداد دارای نشانه مشکوک (صرفاً تحت پایش)</Badge>
            ) : null}
            {report.metadata.lastEventReceivedAt ? (
              <span className="text-[11px] text-slate-500">
                آخرین دریافت: {new Date(report.metadata.lastEventReceivedAt).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })}
              </span>
            ) : null}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {items.map(({ label, value, coverage, icon: Icon }) => (
              <div key={label} className="min-w-0 rounded-2xl border border-violet-100 bg-violet-50/45 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-black leading-5 text-violet-700">
                  <Icon className="h-4 w-4 shrink-0" /> {label}
                </div>
                <div className="mt-2 text-xl font-black tabular-nums text-slate-950">
                  {coverage === "no_data" ? "—" : formatCount(value)}
                </div>
                {coverage !== "complete" ? (
                  <p className="mt-1 text-[10px] font-bold text-amber-700">
                    {coverage === "partial" ? "آمار مشاهده‌شده؛ ممکن است ناقص باشد" : "داده معتبر برای این بازه موجود نیست"}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </Card>
  );
}
