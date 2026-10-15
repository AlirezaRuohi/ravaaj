"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCcw, Save, Sparkles } from "lucide-react";

type AdminResponse = {
  ok: true;
  config: {
    salesEnabled: boolean;
    gift: {
      enabled: boolean;
      valid: boolean;
      key: string | null;
      startsAt: string | null;
      endsAt: string | null;
      giftDays: number;
    };
  };
  plan: {
    id: string;
    key: string;
    name: string;
    monthlyPrice: number;
    yearlyPrice: number;
    active: boolean;
    currency: string;
  } | null;
  metrics: {
    activePaid: number;
    activeGift: number;
    upcoming: number;
    successPaymentCount30d: number;
    successRevenue30d: number;
    failedPaymentCount30d: number;
    unresolvedGiftReviews: number;
  };
  reviewGrants: Array<{
    id: string;
    campaignKey: string;
    status: string;
    adminReason: string | null;
    eligibleAt: string;
    startsAt: string;
    endsAt: string;
    updatedAt: string;
    user: { id: string; name: string | null; email: string | null; phone: string | null };
    workspace: { id: string; displayName: string; slug: string };
    subscription: { id: string; status: string; currentPeriodStart: string; currentPeriodEnd: string } | null;
  }>;
  recentSubscriptionPayments: Array<{
    id: string;
    periodStart: string;
    periodEnd: string;
    workspace: { displayName: string; slug: string };
    accessSource: string;
    plan: { key: string; name: string };
    payment: { orderCode: string; amount: number; status: string; gatewayRef: string | null; createdAt: string };
  }>;
};

function money(value: number) {
  return `${value.toLocaleString("fa-IR")} تومان`;
}

function date(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date(value));
}

export default function RawagPlusAdminClient() {
  const [data, setData] = useState<AdminResponse | null>(null);
  const [price, setPrice] = useState("0");
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/rawag-plus", { credentials: "include", cache: "no-store" });
      const json = await response.json() as AdminResponse & { message?: string };
      if (!response.ok) throw new Error(json.message || "دریافت وضعیت رواج پلاس ناموفق بود.");
      setData(json);
      setPrice(String(json.plan?.monthlyPrice ?? 0));
      setActive(Boolean(json.plan?.active));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دریافت وضعیت رواج پلاس ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function patch(body: Record<string, unknown>) {
    const response = await fetch("/api/admin/rawag-plus", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json() as { message?: string };
    if (!response.ok) throw new Error(json.message || "عملیات ناموفق بود.");
  }

  async function savePlan() {
    setSaving(true);
    setMessage("");
    try {
      await patch({ action: "update_plan", monthlyPrice: Number(price), active });
      setMessage("تنظیمات پلن ذخیره شد. فعال بودن فروش همچنان به RAWAG_PLUS_SALES_ENABLED وابسته است.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره تنظیمات ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function acknowledgeReview(id: string) {
    const reason = window.prompt("یادداشت رسیدگی را وارد کن:");
    if (!reason?.trim()) return;
    setSaving(true);
    setMessage("");
    try {
      await patch({ action: "acknowledge_gift_review", id, reason });
      setMessage("پرونده بررسی و ثبت شد؛ هیچ اشتراکی به‌صورت خودکار تغییر نکرد.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ثبت رسیدگی ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="h-7 w-7 animate-spin text-violet-700" /></div>;

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-violet-700"><Sparkles className="h-5 w-5" /><span className="text-xs font-black">عملیات رواج پلاس</span></div>
          <h1 className="mt-2 text-2xl font-black text-slate-950">کنترل تجاری و پایش Plus</h1>
          <p className="mt-2 text-sm font-bold text-slate-500">قیمت پلن، وضعیت کمپین هدیه، اشتراک‌ها، پرداخت‌ها و پرونده‌های نیازمند بررسی.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/plus-v2/pricing" className="inline-flex h-11 cursor-pointer items-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700 transition hover:bg-violet-100">قیمت پلن‌ها و ۱۸ خدمت</Link>
          <Link href="/admin/rawag-plus/addons" className="inline-flex h-11 items-center rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800">مدیریت خدمات پلاس</Link>
        <button type="button" onClick={() => void load()} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-black text-slate-700">
          <RefreshCcw className="h-4 w-4" /> تازه‌سازی
        </button>
        </div>
      </div>

      {message ? <div className="rounded-2xl border border-violet-100 bg-white p-4 text-xs font-black leading-6 text-violet-800">{message}</div> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="اشتراک پرداختی فعال" value={data?.metrics.activePaid ?? 0} />
        <Metric label="هدیه فعال" value={data?.metrics.activeGift ?? 0} />
        <Metric label="دوره‌های آینده" value={data?.metrics.upcoming ?? 0} />
        <Metric label="Review باز" value={data?.metrics.unresolvedGiftReviews ?? 0} alert={Boolean(data?.metrics.unresolvedGiftReviews)} />
        <Metric label="فروش موفق ۳۰ روز" value={data?.metrics.successPaymentCount30d ?? 0} />
        <Metric label="درآمد اشتراک ۳۰ روز" value={money(data?.metrics.successRevenue30d ?? 0)} />
        <Metric label="پرداخت ناموفق ۳۰ روز" value={data?.metrics.failedPaymentCount30d ?? 0} alert={Boolean(data?.metrics.failedPaymentCount30d)} />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-[24px] border border-slate-200 bg-white p-5">
          <h2 className="font-black text-slate-950">پلن رواج پلاس</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">این بخش فقط Plan DB را مدیریت می‌کند؛ فروش بدون فعال بودن Environment باز نمی‌شود.</p>
          <label className="mt-4 block text-xs font-black text-slate-600">قیمت ماهانه (تومان)
            <input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold outline-none focus:border-violet-400" />
          </label>
          <label className="mt-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-xs font-black text-slate-700">
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} className="accent-violet-700" />
            پلن در کاتالوگ فعال باشد
          </label>
          <button type="button" onClick={() => void savePlan()} disabled={saving || !data?.plan} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-40">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} ذخیره
          </button>
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-white p-5">
          <h2 className="font-black text-slate-950">Feature Flags و کمپین هدیه</h2>
          <div className="mt-4 space-y-3 text-xs font-bold">
            <StatusRow label="فروش Plus" ok={Boolean(data?.config.salesEnabled)} value={data?.config.salesEnabled ? "فعال از Environment" : "بسته"} />
            <StatusRow label="کمپین هدیه" ok={Boolean(data?.config.gift.enabled)} value={data?.config.gift.enabled ? "فعال" : "غیرفعال"} />
            <StatusRow label="پیکربندی کمپین" ok={Boolean(data?.config.gift.valid)} value={data?.config.gift.valid ? "معتبر" : "نامعتبر / ناقص"} />
            <InfoRow label="کلید کمپین" value={data?.config.gift.key || "—"} />
            <InfoRow label="بازه کمپین" value={`${date(data?.config.gift.startsAt ?? null)} تا ${date(data?.config.gift.endsAt ?? null)}`} />
            <InfoRow label="مدت هدیه" value={`${(data?.config.gift.giftDays ?? 0).toLocaleString("fa-IR")} روز`} />
          </div>
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-[11px] font-bold leading-6 text-amber-800">برای جلوگیری از تغییر ناخواسته در Production، Flagهای فروش و کمپین از این صفحه قابل ویرایش نیستند و فقط از Environment مدیریت می‌شوند.</p>
        </div>
      </section>

      <section className="rounded-[24px] border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div><h2 className="font-black text-slate-950">پرونده‌های نیازمند بررسی</h2><p className="mt-1 text-xs font-bold text-slate-500">تعارض هدیه با timeline پرداختی یا merge حساب.</p></div>
          {(data?.reviewGrants.length ?? 0) > 0 ? <AlertTriangle className="h-5 w-5 text-amber-600" /> : <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
        </div>
        <div className="mt-4 space-y-3">
          {data?.reviewGrants.length ? data.reviewGrants.map((grant) => (
            <article key={grant.id} className="rounded-2xl border border-amber-100 bg-amber-50/40 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-black text-slate-900">{grant.workspace.displayName}</p>
                  <p className="mt-1 text-[11px] font-bold text-slate-500" dir="ltr">{grant.id}</p>
                  <p className="mt-2 text-xs font-bold text-amber-800">{grant.adminReason || grant.status}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">{grant.user.name || grant.user.email || grant.user.phone || grant.user.id}</p>
                </div>
                <button type="button" onClick={() => void acknowledgeReview(grant.id)} disabled={saving} className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-black text-white disabled:opacity-40">ثبت رسیدگی</button>
              </div>
            </article>
          )) : <p className="rounded-xl bg-emerald-50 p-4 text-xs font-black text-emerald-800">پرونده باز وجود ندارد.</p>}
        </div>
      </section>

      <section className="rounded-[24px] border border-slate-200 bg-white p-5">
        <h2 className="font-black text-slate-950">آخرین پرداخت‌های اشتراک</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-right text-xs">
            <thead className="text-slate-400"><tr><th className="pb-3">Workspace</th><th className="pb-3">مبلغ</th><th className="pb-3">وضعیت</th><th className="pb-3">دوره</th><th className="pb-3">کد سفارش</th></tr></thead>
            <tbody>
              {(data?.recentSubscriptionPayments ?? []).map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="py-3 font-black text-slate-800">{row.workspace.displayName}</td>
                  <td className="py-3 font-bold">{money(row.payment.amount)}</td>
                  <td className="py-3 font-bold">{row.payment.status}</td>
                  <td className="py-3 font-bold">{date(row.periodStart)} تا {date(row.periodEnd)}</td>
                  <td className="py-3 font-mono text-[11px]" dir="ltr">{row.payment.orderCode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value, alert = false }: { label: string; value: number | string; alert?: boolean }) {
  return <div className={`rounded-2xl border bg-white p-4 ${alert ? "border-amber-200" : "border-slate-200"}`}><p className="text-[11px] font-black text-slate-400">{label}</p><p className={`mt-2 text-xl font-black ${alert ? "text-amber-700" : "text-slate-950"}`}>{typeof value === "number" ? value.toLocaleString("fa-IR") : value}</p></div>;
}
function StatusRow({ label, ok, value }: { label: string; ok: boolean; value: string }) {
  return <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><span className="text-slate-500">{label}</span><span className={ok ? "text-emerald-700" : "text-amber-700"}>{value}</span></div>;
}
function InfoRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><span className="text-slate-500">{label}</span><span className="font-black text-slate-800">{value}</span></div>;
}
