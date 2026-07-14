"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MailCheck, RefreshCcw, Send, Users } from "lucide-react";
import { Badge, Button, Card, EmptyState, MetricCard, PageHeader, StatusBadge } from "./AdminPrimitives";
import { getStatus, type AnyRecord } from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export function CommunicationsOperationsClient() {
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/communications?pageSize=250", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "دریافت ارتباطات ناموفق بود.");
      setRows(Array.isArray(payload.data) ? payload.data : []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "خطا در دریافت ارتباطات"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => scheduleEffectTask(load), [load]);
  const sent = rows.filter((row) => ["sent", "completed", "delivered"].includes(getStatus(row))).length;
  const queued = rows.filter((row) => ["draft", "scheduled", "queued", "sending"].includes(getStatus(row))).length;
  const recipients = useMemo(() => rows.reduce((sum, row) => sum + Number(row.recipientCount ?? row.audienceCount ?? 0), 0), [rows]);
  return <div>
    <PageHeader title="مرکز ارتباطات و ارسال" description="گزارش OTP، تایید خبرنامه، یادآوری لانچ و کمپین‌های ثبت‌شده؛ ارسال جمعی عمومی هنوز غیرفعال است" badge="گزارش ارسال" action={<Button variant="secondary" onClick={load}><RefreshCcw className="h-4 w-4" />به‌روزرسانی</Button>} />
    <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard title="کل کمپین‌ها" value={rows.length} icon={<Send className="h-5 w-5" />} />
      <MetricCard title="ارسال‌شده" value={sent} tone="emerald" icon={<MailCheck className="h-5 w-5" />} />
      <MetricCard title="در صف ارسال" value={queued} tone={queued ? "amber" : "slate"} />
      <MetricCard title="کل مخاطبان" value={recipients} icon={<Users className="h-5 w-5" />} />
    </div>
    {loading ? <Card className="p-10 text-center font-black text-slate-400">در حال بارگذاری کمپین‌ها…</Card> : null}
    {error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</div> : null}
    {!loading && !error && !rows.length ? <EmptyState title="کمپین ارتباطی وجود ندارد" description="OTP، تایید خبرنامه و یادآوری لانچ فعال‌اند؛ ساخت و ارسال کمپین جمعی تا اضافه‌شدن صف اختصاصی در این صفحه انجام نمی‌شود." /> : null}
    {!loading && !error && rows.length ? <div className="grid gap-4 xl:grid-cols-2">{rows.map((row) => <Card key={String(row.id)} className="p-5">
      <div className="flex items-start justify-between gap-3"><div><p className="font-black text-slate-900">{String(row.title ?? row.name ?? row.id)}</p><p className="mt-2 text-xs font-bold text-slate-500">کانال: {String(row.channel ?? row.channels ?? "اعلان")}</p></div><StatusBadge status={getStatus(row)} /></div>
      <div className="mt-4 flex flex-wrap gap-2"><Badge tone="violet">مخاطب: {String(row.recipientCount ?? row.audienceCount ?? 0)}</Badge><Badge tone="emerald">تحویل: {String(row.deliveredCount ?? 0)}</Badge><Badge tone="rose">خطا: {String(row.failedCount ?? 0)}</Badge></div>
      <Link href={`/admin/communications/${encodeURIComponent(String(row.id))}`} className="mt-4 inline-flex rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white">مشاهده گزارش و جزئیات</Link>
    </Card>)}</div> : null}
  </div>;
}
