"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, ImageIcon, LayoutTemplate, RefreshCcw } from "lucide-react";
import { Badge, Button, Card, EmptyState, MetricCard, PageHeader, StatusBadge } from "./AdminPrimitives";
import { getStatus, type AnyRecord } from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export function LandingBannersClient() {
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/banners?pageSize=100", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "دریافت بنرها ناموفق بود.");
      setRows(Array.isArray(payload.data) ? payload.data : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "خطا در دریافت بنرها");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);
  const active = rows.filter((row) => ["active", "approved", "published"].includes(getStatus(row))).length;
  const scheduled = rows.filter((row) => getStatus(row) === "scheduled").length;
  const landing = rows.filter((row) => ["landing", "home", "homepage", "hero"].includes(String(row.placement ?? "").toLowerCase())).length;
  const visible = useMemo(() => status === "all" ? rows : rows.filter((row) => getStatus(row) === status), [rows, status]);

  return <div>
    <PageHeader
      title="بنر و Hero صفحه اصلی"
      description="بنر فعال با جایگاه landing، home یا hero مستقیماً متن، تصویر و CTA صفحه اصلی را کنترل می‌کند."
      badge="متصل به صفحه اصلی"
      action={<div className="flex gap-2"><Link href="/" target="_blank"><Button variant="secondary"><Eye className="h-4 w-4" />پیش‌نمایش سایت</Button></Link><Button variant="secondary" onClick={load}><RefreshCcw className="h-4 w-4" />به‌روزرسانی</Button></div>}
    />
    <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard title="کل بنرها" value={rows.length} icon={<ImageIcon className="h-5 w-5" />} />
      <MetricCard title="فعال" value={active} tone="emerald" />
      <MetricCard title="زمان‌بندی‌شده" value={scheduled} tone={scheduled ? "amber" : "slate"} />
      <MetricCard title="جایگاه صفحه اصلی" value={landing} icon={<LayoutTemplate className="h-5 w-5" />} />
    </div>
    <div className="mb-4 flex flex-wrap gap-2">
      {[{ key: "all", label: "همه" }, { key: "active", label: "فعال" }, { key: "scheduled", label: "زمان‌بندی‌شده" }, { key: "draft", label: "پیش‌نویس" }].map((item) => <button key={item.key} type="button" onClick={() => setStatus(item.key)} className={`rounded-xl px-4 py-2 text-xs font-black ${status === item.key ? "bg-violet-700 text-white" : "border border-violet-100 bg-white text-slate-600"}`}>{item.label}</button>)}
    </div>
    {loading ? <Card className="p-10 text-center font-black text-slate-400">در حال بارگذاری بنرها…</Card> : null}
    {error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</div> : null}
    {!loading && !error && !visible.length ? <EmptyState title="بنری در این وضعیت نیست" description="برای نمایش روی صفحه اصلی، جایگاه را landing و وضعیت را active یا published قرار دهید." /> : null}
    {!loading && !error && visible.length ? <div className="grid gap-4 xl:grid-cols-2">{visible.map((row) => {
      const id = String(row.id ?? row.recordId ?? "");
      return <Card key={id} className="p-5">
        <div className="flex items-start justify-between gap-3"><div><p className="font-black text-slate-950">{String(row.title ?? "بنر بدون عنوان")}</p><p className="mt-2 text-xs font-bold text-slate-500">جایگاه: {String(row.placement ?? "تعیین نشده")}</p></div><StatusBadge status={getStatus(row)} /></div>
        <p className="mt-4 line-clamp-2 text-sm font-bold leading-7 text-slate-600">{String(row.description ?? row.subtitle ?? "برای این بنر توضیحی ثبت نشده است.")}</p>
        <div className="mt-4 flex flex-wrap gap-2"><Badge tone="violet">CTA: {String(row.cta ?? row.ctaLabel ?? "—")}</Badge><Badge tone="slate">لینک: {String(row.link ?? row.href ?? "—")}</Badge></div>
        <Link href={`/admin/banners/${encodeURIComponent(id)}`} className="mt-4 inline-flex rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white">ویرایش و زمان‌بندی</Link>
      </Card>;
    })}</div> : null}
  </div>;
}
