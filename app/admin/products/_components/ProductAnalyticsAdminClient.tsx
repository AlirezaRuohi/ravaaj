"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Growth = {
  state: "new" | "unchanged" | "comparable" | "insufficient" | string;
  delta: number;
  percent: number | null;
};

type Row = {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  status: string;
  ownerName: string | null;
  publishedAt?: string | null;
  updatedAt?: string;
  validViews: number;
  uniqueVisitors: number;
  sessions: number;
  outboundClicks: number;
  activeFollowers: number;
  growth: Growth;
};

type Payload = {
  items: Row[];
  totalFiltered: number;
  page: number;
  pageSize: number;
  summary: {
    validViews: number;
    uniqueVisitors: number;
    sessions: number;
    outboundClicks: number;
  };
  metadata: {
    timezone: string;
    range: { from: string; to: string };
    comparisonRange: { from: string; to: string };
    coverage: string;
    dataStartAt: string | null;
    lastEventReceivedAt: string | null;
    lastAggregatedAt: string | null;
  };
};

const statusLabel: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار",
  needs_edit: "نیازمند اصلاح",
  approved: "تأییدشده",
  published: "منتشرشده",
  paused: "متوقف",
  rejected: "ردشده",
  removed: "حذف‌شده",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" });
}

function growthLabel(growth: Growth) {
  if (growth.state === "new") return "جدید";
  if (growth.state === "insufficient") return "داده ناکافی";
  if (growth.state === "unchanged") return "بدون تغییر";
  if (growth.percent == null) return "—";
  return `${growth.percent > 0 ? "+" : ""}${growth.percent.toFixed(1)}٪`;
}

export default function ProductAnalyticsAdminClient() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(sp.get("q") || "");
  const [owner, setOwner] = useState(sp.get("owner") || "");

  const params = useMemo(() => {
    const p = new URLSearchParams(sp.toString());
    if (!p.get("page")) p.set("page", "1");
    if (!p.get("pageSize")) p.set("pageSize", "25");
    if (!p.get("sort")) p.set("sort", "updatedAt");
    if (!p.get("direction")) p.set("direction", "desc");
    p.set("timezone", "Asia/Tehran");
    return p;
  }, [sp]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/products/analytics?${params.toString()}`, {
      signal: controller.signal,
      credentials: "include",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error((await response.json().catch(() => ({}))).error || "خطا در دریافت گزارش");
        }
        return response.json() as Promise<Payload>;
      })
      .then((payload) => {
        setError("");
        setData(payload);
      })
      .catch((cause) => {
        if (cause instanceof Error && cause.name !== "AbortError") setError(cause.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [params]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (query.trim()) p.set("q", query.trim());
      else p.delete("q");
      p.set("page", "1");
      if (p.toString() !== sp.toString()) {
        router.replace(`${pathname}?${p.toString()}`, { scroll: false });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [pathname, query, router, sp]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (owner.trim()) p.set("owner", owner.trim());
      else p.delete("owner");
      p.set("page", "1");
      if (p.toString() !== sp.toString()) {
        router.replace(`${pathname}?${p.toString()}`, { scroll: false });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [owner, pathname, router, sp]);

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(sp.toString());
    if (value) p.set(key, value);
    else p.delete(key);
    if (key !== "page") p.set("page", "1");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const clearFilters = () => {
    const p = new URLSearchParams();
    p.set("page", "1");
    p.set("pageSize", String(sp.get("pageSize") || 25));
    p.set("sort", "updatedAt");
    p.set("direction", "desc");
    setQuery("");
    setOwner("");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  const page = Number(sp.get("page") || 1);
  const pageSize = Number(sp.get("pageSize") || 25);
  const pages = Math.max(1, Math.ceil((data?.totalFiltered || 0) / pageSize));
  const returnTo = `${pathname}?${sp.toString()}`;

  return (
    <main dir="rtl" className="p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-950">محصولات</h1>
            <p className="mt-1 text-sm font-bold text-slate-500">
              {data
                ? `${data.totalFiltered.toLocaleString("fa-IR")} نتیجه فیلترشده`
                : "مدیریت و تحلیل محصولات"}
            </p>
          </div>
          <Link
            href="/admin/products/new"
            className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-black text-white no-underline"
          >
            افزودن محصول
          </Link>
        </div>

        <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-2 xl:grid-cols-4">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجو نام، slug یا ID"
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400"
          />
          <input
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            placeholder="مالک یا workspace"
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-violet-400"
          />
          <select
            value={sp.get("status") || ""}
            onChange={(event) => setParam("status", event.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="">همه وضعیت‌ها</option>
            {Object.entries(statusLabel).map(([key, value]) => (
              <option key={key} value={key}>{value}</option>
            ))}
          </select>
          <input
            value={sp.get("category") || ""}
            onChange={(event) => setParam("category", event.target.value)}
            placeholder="دسته‌بندی"
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          />

          <select
            value={sp.get("metricFilter") || ""}
            onChange={(event) => setParam("metricFilter", event.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="">همه وضعیت‌های تحلیلی</option>
            <option value="growing">در حال رشد</option>
            <option value="declining">در حال افت</option>
            <option value="no_views">بدون بازدید</option>
            <option value="no_clicks">بدون کلیک خروجی</option>
          </select>
          <select
            value={sp.get("sort") || "updatedAt"}
            onChange={(event) => setParam("sort", event.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="updatedAt">آخرین ویرایش</option>
            <option value="publishedAt">زمان انتشار</option>
            <option value="views">بازدید بازه</option>
            <option value="outbound">کلیک خروجی</option>
            <option value="followers">دنبال‌کننده فعال</option>
            <option value="growth">رشد/افت</option>
            <option value="title">نام محصول</option>
          </select>
          <select
            value={sp.get("direction") || "desc"}
            onChange={(event) => setParam("direction", event.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            <option value="desc">نزولی</option>
            <option value="asc">صعودی</option>
          </select>
          <select
            value={String(pageSize)}
            onChange={(event) => setParam("pageSize", event.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            {[25, 50, 100].map((value) => (
              <option key={value} value={value}>{value.toLocaleString("fa-IR")} ردیف</option>
            ))}
          </select>

          <label className="grid gap-1 text-xs font-black text-slate-500">
            شروع بازه گزارش
            <input
              type="date"
              value={sp.get("from") || ""}
              onChange={(event) => setParam("from", event.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800"
            />
          </label>
          <label className="grid gap-1 text-xs font-black text-slate-500">
            پایان بازه گزارش
            <input
              type="date"
              value={sp.get("to") || ""}
              onChange={(event) => setParam("to", event.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800"
            />
          </label>
          <label className="grid gap-1 text-xs font-black text-slate-500">
            انتشار از
            <input
              type="date"
              value={sp.get("publishedFrom") || ""}
              onChange={(event) => setParam("publishedFrom", event.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800"
            />
          </label>
          <label className="grid gap-1 text-xs font-black text-slate-500">
            انتشار تا
            <input
              type="date"
              value={sp.get("publishedTo") || ""}
              onChange={(event) => setParam("publishedTo", event.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal text-slate-800"
            />
          </label>

          <button
            type="button"
            onClick={clearFilters}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-black text-slate-600 hover:bg-slate-50"
          >
            پاک کردن فیلترها
          </button>
        </section>

        {data ? (
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              ["محصولات نتیجه", data.totalFiltered],
              ["بازدید معتبر", data.summary.validViews],
              ["بازدیدکننده یکتا", data.summary.uniqueVisitors],
              ["نشست", data.summary.sessions],
              ["کلیک خروجی", data.summary.outboundClicks],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-xs font-black text-slate-500">{label}</div>
                <div className="mt-2 text-2xl font-black text-slate-950">
                  {Number(value).toLocaleString("fa-IR")}
                </div>
              </div>
            ))}
          </section>
        ) : null}

        {data?.metadata ? (
          <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-500">
            <span className="rounded-full bg-slate-100 px-3 py-1.5">
              پوشش: {data.metadata.coverage === "complete"
                ? "کامل"
                : data.metadata.coverage === "partial"
                  ? "ناقص"
                  : "هنوز داده‌ای نیست"}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5">
              بازه: {formatDate(data.metadata.range.from)} تا {formatDate(data.metadata.range.to)}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5">
              مقایسه: {formatDate(data.metadata.comparisonRange.from)} تا {formatDate(data.metadata.comparisonRange.to)}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1.5">
              منطقه زمانی: {data.metadata.timezone}
            </span>
            {data.metadata.dataStartAt ? (
              <span className="rounded-full bg-slate-100 px-3 py-1.5">
                شروع داده معتبر: {formatDate(data.metadata.dataStartAt)}
              </span>
            ) : null}
            {data.metadata.lastEventReceivedAt ? (
              <span className="rounded-full bg-slate-100 px-3 py-1.5">
                آخرین رویداد: {formatDate(data.metadata.lastEventReceivedAt)}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {error ? <div className="p-6 text-sm font-bold text-rose-600">{error}</div> : null}
          <div className="overflow-x-auto">
            <table className="min-w-[1180px] w-full text-right text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs font-black text-slate-500">
                <tr>
                  <th className="px-4 py-3">محصول</th>
                  <th className="px-4 py-3">وضعیت</th>
                  <th className="px-4 py-3">مالک</th>
                  <th className="px-4 py-3">بازدید معتبر</th>
                  <th className="px-4 py-3">یکتا</th>
                  <th className="px-4 py-3">نشست</th>
                  <th className="px-4 py-3">کلیک خروجی</th>
                  <th className="px-4 py-3">رشد/افت</th>
                  <th className="px-4 py-3">دنبال‌کننده فعال</th>
                  <th className="px-4 py-3">زمان مرتبط</th>
                  <th className="px-4 py-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && !data ? (
                  <tr>
                    <td colSpan={11} className="p-8 text-center text-slate-400">در حال بارگذاری…</td>
                  </tr>
                ) : (data?.items || []).length === 0 ? (
                  <tr>
                    <td colSpan={11} className="p-8 text-center font-bold text-slate-500">
                      هیچ محصولی با این فیلترها پیدا نشد.
                    </td>
                  </tr>
                ) : (data?.items || []).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-black text-slate-900">{row.title}</div>
                      <div className="mt-1 text-[11px] font-mono text-slate-400">{row.slug}</div>
                    </td>
                    <td className="px-4 py-3 font-bold">{statusLabel[row.status] || row.status}</td>
                    <td className="px-4 py-3">{row.ownerName || "—"}</td>
                    <td className="px-4 py-3 font-black">{row.validViews.toLocaleString("fa-IR")}</td>
                    <td className="px-4 py-3">{row.uniqueVisitors.toLocaleString("fa-IR")}</td>
                    <td className="px-4 py-3">{row.sessions.toLocaleString("fa-IR")}</td>
                    <td className="px-4 py-3">{row.outboundClicks.toLocaleString("fa-IR")}</td>
                    <td className="px-4 py-3">{growthLabel(row.growth)}</td>
                    <td className="px-4 py-3">{row.activeFollowers.toLocaleString("fa-IR")}</td>
                    <td className="px-4 py-3">{formatDate(row.publishedAt || row.updatedAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Link
                          href={`/admin/products/${row.id}/analytics?returnTo=${encodeURIComponent(returnTo)}`}
                          className="font-black text-violet-700"
                        >
                          تحلیل
                        </Link>
                        <Link href={`/admin/products/${row.id}`} className="font-black text-slate-600">
                          ویرایش
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <button
              disabled={page <= 1}
              onClick={() => setParam("page", String(page - 1))}
              className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
            >
              قبلی
            </button>
            <span className="font-bold text-slate-500">
              صفحه {page.toLocaleString("fa-IR")} از {pages.toLocaleString("fa-IR")}
            </span>
            <button
              disabled={page >= pages}
              onClick={() => setParam("page", String(page + 1))}
              className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
            >
              بعدی
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
