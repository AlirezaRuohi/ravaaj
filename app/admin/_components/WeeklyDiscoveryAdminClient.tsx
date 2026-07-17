"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Box,
  Eye,
  Heart,
  Lightbulb,
  Megaphone,
  MessageCircle,
  RefreshCw,
  Save,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  AdminToast,
  Badge,
  Button,
  Card,
  MetricCard,
  PageHeader,
  cn,
} from "./AdminPrimitives";

type WeeklyType = "product" | "idea" | "campaign";

type WeeklyItem = {
  id: number;
  type: WeeklyType;
  slug: string;
  href: string;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  growth: number;
  emoji: string;
  image: string;
  imageTone: string;
};

type WeeklySettings = {
  id: string;
  displayLimit: number;
  updatedAt?: string;
  updatedBy?: string;
  note?: string;
};

type ApiPayload = {
  settings?: WeeklySettings;
  total?: number;
  visibleCount?: number;
  data?: WeeklyItem[];
  candidates?: WeeklyItem[];
  message?: string;
  error?: string;
};

const QUICK_LIMITS = [6, 8, 10, 12, 16, 20, 24];
const MAX_LIMIT = 60;

function fa(value: number | string) {
  if (typeof value === "number") return new Intl.NumberFormat("fa-IR").format(value);
  return value;
}

function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function normalizeLimit(value: string | number) {
  const numeric = typeof value === "number" ? value : Number(toEnglishDigits(value).replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(numeric)) return 10;
  return Math.min(MAX_LIMIT, Math.max(1, Math.floor(numeric)));
}

function typeLabel(type: WeeklyType) {
  if (type === "product") return "محصول";
  if (type === "idea") return "ایده/نیاز";
  return "همراهی";
}

function typeTone(type: WeeklyType): "violet" | "emerald" | "amber" {
  if (type === "product") return "violet";
  if (type === "idea") return "emerald";
  return "amber";
}

function typeIcon(type: WeeklyType) {
  if (type === "product") return <Box className="h-4 w-4" />;
  if (type === "idea") return <Lightbulb className="h-4 w-4" />;
  return <Megaphone className="h-4 w-4" />;
}

export function WeeklyDiscoveryAdminClient() {
  const [settings, setSettings] = useState<WeeklySettings | null>(null);
  const [items, setItems] = useState<WeeklyItem[]>([]);
  const [candidates, setCandidates] = useState<WeeklyItem[]>([]);
  const [limit, setLimit] = useState("10");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<{ type: "ok" | "error" | "warning"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/weekly-discovery", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as ApiPayload;
      if (!res.ok) throw new Error(json?.error || "دریافت تنظیمات جعبه کشف ناموفق بود.");
      setSettings(json.settings ?? null);
      setLimit(String(json.settings?.displayLimit ?? 10));
      setNote(json.settings?.note ?? "");
      setItems(json.data ?? []);
      setCandidates(json.candidates ?? json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص در دریافت داده");
    } finally {
      setLoading(false);
    }
  }, []);

  async function save(nextLimit?: number) {
    const displayLimit = normalizeLimit(nextLimit ?? limit);
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/weekly-discovery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayLimit, note }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiPayload;
      if (!res.ok) throw new Error(json?.error || "ذخیره تنظیمات ناموفق بود.");
      setSettings(json.settings ?? null);
      setLimit(String(json.settings?.displayLimit ?? displayLimit));
      setItems(json.data ?? []);
      setCandidates(json.candidates ?? []);
      setMessage({ type: "ok", text: json.message || `از این به بعد ${fa(displayLimit)} آیتم اول نمایش داده می‌شود.` });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ذخیره تنظیمات ناموفق بود." });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [load]);

  const numericLimit = normalizeLimit(limit);
  const previewItems = useMemo(() => candidates.slice(0, numericLimit), [candidates, numericLimit]);
  const hiddenCount = Math.max(0, candidates.length - previewItems.length);
  const productCount = previewItems.filter((item) => item.type === "product").length;
  const ideaCount = previewItems.filter((item) => item.type === "idea").length;
  const campaignCount = previewItems.filter((item) => item.type === "campaign").length;

  return (
    <div>
      <PageHeader
        title="کنترل جعبه کشف هفتگی"
        description="از اینجا مشخص می‌کنی صفحه عمومی جعبه کشف هفتگی چند آیتم اول رتبه‌بندی را نمایش بدهد؛ مثلاً فقط ۱۰ تای اول یا هر عددی که لازم داری."
        badge="Weekly Discovery"
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/weekly-discovery" target="_blank" className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-black text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:bg-slate-50">
              <Eye className="h-4 w-4" /> مشاهده صفحه عمومی
            </Link>
            <Button variant="secondary" onClick={load} disabled={loading || saving}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> به‌روزرسانی
            </Button>
          </div>
        }
      />

      <AdminToast message={message} onClose={() => setMessage(null)} />

      {error ? (
        <Card className="mb-4 border-rose-200 bg-rose-50 p-4 text-sm font-black text-rose-700">
          {error}
        </Card>
      ) : null}

      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="تعداد فعلی نمایش" value={settings ? fa(settings.displayLimit) : "—"} description="عددی که الان روی صفحه عمومی اعمال می‌شود" icon={<Sparkles className="h-5 w-5" />} />
        <MetricCard title="کاندیدهای موجود" value={fa(candidates.length)} description="کل آیتم‌های رتبه‌بندی‌شده قبل از محدودسازی" tone="slate" icon={<Trophy className="h-5 w-5" />} />
        <MetricCard title="نمایش در پیش‌نمایش" value={fa(previewItems.length)} description={hiddenCount ? `${fa(hiddenCount)} آیتم بعدی مخفی می‌ماند` : "همه کاندیدها نمایش داده می‌شوند"} tone="emerald" icon={<Eye className="h-5 w-5" />} />
        <MetricCard title="ترکیب نمایش" value={`${fa(productCount)} / ${fa(ideaCount)} / ${fa(campaignCount)}`} description="محصول / ایده‌نیاز / همراهی" tone="amber" icon={<Box className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 bg-gradient-to-l from-violet-50 to-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-black text-slate-950">تنظیم تعداد نمایش</p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">عدد را وارد کن یا از گزینه‌های سریع استفاده کن. صفحه عمومی فقط همین تعداد آیتم اول را نشان می‌دهد.</p>
              </div>
              <Badge tone="violet">Audit فعال</Badge>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-500">تعداد آیتم قابل نمایش</span>
              <input
                dir="ltr"
                inputMode="numeric"
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
                className="h-14 w-full rounded-3xl border border-slate-200 bg-white px-4 text-center text-2xl font-black text-slate-950 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                placeholder="10"
              />
              <span className="mt-2 block text-[11px] font-bold leading-5 text-slate-400">حد مجاز: ۱ تا {fa(MAX_LIMIT)} آیتم. اگر عدد بزرگ‌تر از کاندیدها باشد، فقط همان کاندیدهای موجود نمایش داده می‌شوند.</span>
            </label>

            <div>
              <p className="mb-2 text-xs font-black text-slate-500">انتخاب سریع</p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 xl:grid-cols-4">
                {QUICK_LIMITS.map((value) => {
                  const active = numericLimit === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setLimit(String(value))}
                      className={cn(
                        "h-10 rounded-2xl text-sm font-black transition",
                        active ? "bg-violet-700 text-white shadow-lg shadow-violet-100" : "bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                      )}
                    >
                      {fa(value)} تا
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-500">یادداشت داخلی تغییر</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={4}
                className="w-full resize-none rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold leading-7 text-slate-700 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-100"
                placeholder="مثلاً: برای کمپین هفته، فقط ۱۰ آیتم اول نمایش داده شود."
              />
            </label>

            <Button onClick={() => save()} disabled={saving || loading} className="w-full">
              <Save className="h-4 w-4" /> {saving ? "در حال ذخیره…" : "ذخیره و اعمال روی صفحه عمومی"}
            </Button>

            {settings?.updatedAt ? (
              <div className="rounded-3xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-500">
                آخرین تغییر: <span dir="ltr" className="font-black text-slate-700">{settings.updatedAt}</span>
                {settings.updatedBy ? <span> توسط {settings.updatedBy}</span> : null}
              </div>
            ) : null}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-white p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-base font-black text-slate-950">پیش‌نمایش رتبه‌بندی عمومی</p>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">این لیست همان چیزی است که بعد از ذخیره، کاربر در صفحه جعبه کشف می‌بیند.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="emerald">نمایش: {fa(previewItems.length)}</Badge>
              <Badge tone="slate">مخفی: {fa(hiddenCount)}</Badge>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm font-black text-slate-400">در حال دریافت داده‌های جعبه کشف…</div>
          ) : previewItems.length ? (
            <div className="divide-y divide-slate-100">
              {previewItems.map((item, index) => (
                <div key={`${item.type}-${item.slug}-${item.id}`} className="group grid gap-3 p-4 transition hover:bg-slate-50 lg:grid-cols-[64px_minmax(0,1fr)_220px] lg:items-center">
                  <div className="flex items-center gap-3 lg:justify-center">
                    <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-lg font-black ring-1", index < 3 ? "bg-amber-50 text-amber-700 ring-amber-100" : "bg-slate-100 text-slate-600 ring-slate-200")}>{fa(index + 1)}</span>
                  </div>

                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge tone={typeTone(item.type)}>{typeIcon(item.type)} {typeLabel(item.type)}</Badge>
                      <Badge tone="slate">{item.creator || "بدون سازنده"}</Badge>
                    </div>
                    <Link href={item.href || "#"} target="_blank" className="line-clamp-1 text-sm font-black text-slate-950 transition hover:text-violet-700">
                      {item.title}
                    </Link>
                    <p className="mt-1 line-clamp-1 text-xs font-bold text-slate-500">{item.description || "—"}</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <MiniStat icon={<Heart className="h-3.5 w-3.5" />} value={item.likes} label="لایک" />
                    <MiniStat icon={<Eye className="h-3.5 w-3.5" />} value={item.views} label="بازدید" />
                    <MiniStat icon={<MessageCircle className="h-3.5 w-3.5" />} value={item.comments} label="نظر" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center">
              <p className="text-sm font-black text-slate-700">کاندیدی برای جعبه کشف پیدا نشد.</p>
              <p className="mt-2 text-xs font-bold text-slate-400">بعد از ثبت محصول، نیاز یا همراهی، اینجا پیش‌نمایش ساخته می‌شود.</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function MiniStat({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white p-2 ring-1 ring-slate-100">
      <div className="flex items-center justify-center gap-1 text-xs font-black text-slate-700">
        {icon}
        {fa(value)}
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-400">{label}</div>
    </div>
  );
}
