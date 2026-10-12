"use client";

import { useEffect, useState } from "react";
import { BarChart3, Crown, HardDrive, ShieldCheck, UsersRound, RefreshCcw, Plus, Trash2 } from "lucide-react";
import Link from "next/link";

type Usage = {
  ok: boolean;
  code?: string;
  scope: { userId: string; workspaceId: string };
  v2LimitsEnforced: boolean;
  v2FeaturesEnabled: boolean;
  workspacePlanKey: string;
  personalPlanKeys: string[];
  workspace: {
    managingMembers: { active: number; pendingInvites: number; used: number; limit: number };
    storage: { usedBytes: number; limitBytes: number; usedMiB: number; limitMiB: number; overLimit: boolean };
    mediaMiBPerContent: number;
    feedbackChoicesPerContent: number;
    advancedAnalyticsAndExport: boolean;
    premiumProfileDesigns: boolean;
    weeklyPerformanceDigest: boolean;
  };
  quotaWarning: string | null;
};

function AmountMeter({ label, used, limit, suffix }: { label: string; used: number; limit: number; suffix: string }) {
  const fraction = limit > 0 ? Math.min(100, used / limit * 100) : 0;
  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3 text-sm font-extrabold text-slate-800">
        <span>{label}</span><span dir="ltr" className="tabular-nums text-violet-700">{used.toLocaleString("fa-IR")} / {limit.toLocaleString("fa-IR")} {suffix}</span>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-violet-100" role="progressbar" aria-label={label}
        aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(limit, used)}>
        <div className="h-full rounded-full bg-gradient-to-l from-violet-700 to-fuchsia-500 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${fraction}%` }} />
      </div>
      {used > limit ? <p className="mt-3 text-xs font-bold leading-6 text-amber-800">ظرفیت این دوره کمتر شده است. موارد قبلی محفوظ می‌مانند، اما افزودن مورد جدید محدود می‌شود.</p> : null}
    </div>
  );
}


function FeedbackManager({ workspaceId, enabled }: { workspaceId: string; enabled: boolean }) {
  const [targetType, setTargetType] = useState<"product" | "need" | "campaign">("product");
  const [targetId, setTargetId] = useState("");
  const [choices, setChoices] = useState(["خیلی خوب بود", "به کارم آمد", "اطلاعات بیشتر", "نیاز به بهبود"]);
  const [active, setActive] = useState(false);
  const [textEnabled, setTextEnabled] = useState(true);
  const [result, setResult] = useState("");
  const [responses, setResponses] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  async function load() {
    if (!targetId.trim() || !enabled) return;
    setBusy(true); setResult("");
    const q = new URLSearchParams({ workspaceId, targetType, targetId: targetId.trim() });
    try {
      const res = await fetch(`/api/me/revenue/plus-v2/feedback?${q.toString()}`, { cache: "no-store" });
      const payload: { ok?: boolean; config?: { choices?: unknown; active?: boolean; textEnabled?: boolean; responseCount?: number } | null; message?: string } = await res.json();
      if (!res.ok || !payload.ok) throw new Error(payload.message ?? "اطلاعات فرم دریافت نشد.");
      if (payload.config) {
        if (Array.isArray(payload.config.choices) && payload.config.choices.length >= 1 && payload.config.choices.length <= 4
          && payload.config.choices.every((label) => typeof label === "string")) {
          setChoices(payload.config.choices as string[]);
        }
        setActive(Boolean(payload.config.active));
        setTextEnabled(Boolean(payload.config.textEnabled));
        setResponses(payload.config.responseCount ?? 0);
        setResult("تنظیمات فرم موجود بارگذاری شد.");
      } else {
        setActive(false); setResponses(null); setResult("برای این محتوا هنوز فرم اختصاصی ثبت نشده است.");
      }
    } catch (error) { setResult(error instanceof Error ? error.message : "دریافت تنظیمات ممکن نیست."); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!targetId.trim() || !enabled || busy) return;
    setBusy(true); setResult("");
    try {
      const res = await fetch("/api/me/revenue/plus-v2/feedback", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, targetType, targetId: targetId.trim(), choices, active, textEnabled }),
      });
      const payload: { ok?: boolean; message?: string; code?: string } = await res.json();
      if (!res.ok || !payload.ok) throw new Error(payload.message ?? "تنظیمات ذخیره نشد.");
      setResult("تنظیمات واکنش‌های اختصاصی ثبت شد.");
    } catch (error) { setResult(error instanceof Error ? error.message : "ذخیره‌سازی ناموفق بود."); }
    finally { setBusy(false); }
  }
  const reportQ = new URLSearchParams({ workspaceId, targetType, targetId: targetId.trim() });
  return (
    <section className="mt-7 rounded-[25px] border border-violet-100 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="feedback-v2-heading">
      <h2 id="feedback-v2-heading" className="text-lg font-black text-slate-900">مدیریت واکنش و فرم بازخورد</h2>
      <p className="mt-2 text-xs font-semibold leading-7 text-slate-600">برای محصول، نیاز یا همراهی منتشرشده تا چهار واکنش اختصاصی تعریف کن. پس از دریافت اولین پاسخ، متن گزینه‌ها ثابت می‌ماند تا گزارش‌ها معتبر باشند.</p>
      {!enabled && <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs font-bold text-amber-900">این ابزار هنوز در این محیط در دسترس نیست.</p>}
      <div className="mt-4 grid gap-3 md:grid-cols-[160px_minmax(0,1fr)]">
        <label className="text-xs font-bold text-slate-700">نوع محتوا
          <select disabled={busy || !enabled} value={targetType} onChange={(event) => { setTargetType(event.target.value as typeof targetType); setResponses(null); }}
            className="mt-2 min-h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
            <option value="product">محصول</option><option value="need">نیاز</option><option value="campaign">همراهی</option>
          </select>
        </label>
        <label className="text-xs font-bold text-slate-700">شناسه یا اسلاگ محتوا
          <input disabled={busy || !enabled} dir="ltr" type="text" maxLength={160} value={targetId} onChange={(event) => { setTargetId(event.target.value); setResponses(null); }}
            placeholder="مثلاً my-product" className="mt-2 block min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-violet-500" />
        </label>
      </div>
      {(responses ?? 0) > 0 && <p className="mt-4 text-xs font-semibold leading-7 text-slate-600">برای حفظ اعتبار پاسخ‌های قبلی، تعداد و عنوان واکنش‌ها قابل تغییر نیست.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {choices.map((label, index) => (
          <div key={index} className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-xs font-bold text-slate-700">واکنش {Number(index + 1).toLocaleString("fa-IR")}
              <input value={label} minLength={2} maxLength={32} disabled={!enabled || busy || (responses ?? 0) > 0}
                onChange={(event) => setChoices((old) => old.map((entry, i) => i === index ? event.target.value : entry))}
                className="mt-2 block min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-800 outline-none focus:border-violet-500 disabled:bg-slate-50 disabled:text-slate-500" />
            </label>
            <button type="button" aria-label={`حذف واکنش ${Number(index + 1).toLocaleString("fa-IR")}`}
              disabled={!enabled || busy || choices.length === 1 || (responses ?? 0) > 0}
              onClick={() => setChoices((old) => old.filter((_, i) => i !== index))}
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
              <Trash2 size={17} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <button type="button" disabled={!enabled || busy || choices.length >= 4 || (responses ?? 0) > 0}
        onClick={() => setChoices((old) => [...old, ""])}
        className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 px-4 text-xs font-bold text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
        <Plus size={17} aria-hidden="true" /> افزودن واکنش
      </button>
      <div className="mt-4 flex flex-wrap gap-5">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
          <input disabled={!enabled || busy} type="checkbox" checked={textEnabled} onChange={(event) => setTextEnabled(event.target.checked)} className="size-4 accent-violet-700" /> دریافت توضیح متنی
        </label>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
          <input disabled={!enabled || busy} type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} className="size-4 accent-violet-700" /> فرم فعال باشد
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!enabled || busy || !targetId.trim()} onClick={() => void load()}
          className="min-h-11 cursor-pointer rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50">بارگذاری تنظیمات</button>
        <button type="button" disabled={!enabled || busy || !targetId.trim()} onClick={() => void save()}
          className="min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-xs font-black text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? "در حال پردازش..." : "ذخیره تنظیمات"}
        </button>
        {responses !== null && <a href={`/api/me/revenue/plus-v2/feedback/report?${reportQ.toString()}`}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-4 text-xs font-black text-violet-700 hover:bg-violet-50">گزارش CSV ({responses.toLocaleString("fa-IR")} پاسخ)</a>}
      </div>
      <p role="status" className="mt-3 text-xs font-bold leading-7 text-slate-600">{result}</p>
    </section>
  );
}

export default function PlusV2UsageClient({ workspaceId }: { workspaceId?: string }) {
  const [data, setData] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const q = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : "";
    fetch(`/api/me/revenue/plus-v2/usage${q}`, { credentials: "same-origin", signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const payload: Usage = await response.json();
        if (!response.ok || !payload.ok) throw new Error(payload.code === "PLUS_V2_SCHEMA_PENDING"
          ? "بخش جدید رواج پلاس در این محیط هنوز به‌روزرسانی نشده است." : "اطلاعات سهمیه‌ها در دسترس نیست.");
        setData(payload); setError("");
      }).catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "خطا در دریافت اطلاعات.");
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [workspaceId, reload]);
  const workspace = data?.workspace;
  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-12 sm:px-6" dir="rtl">
      <section className="rounded-[26px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="text-xs font-black text-violet-700">مدیریت اشتراک</span>
            <h1 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">ظرفیت‌ها و امکانات رواج پلاس</h1>
            <p className="mt-2 max-w-2xl text-sm font-semibold leading-8 text-slate-600">سهمیه اعضا، فضای رسانه و ابزارهای پلن را بر اساس اطلاعات واقعی حساب ببین. کاهش پلن، محتوای قبلی را حذف نمی‌کند.</p>
          </div>
          <button type="button" onClick={() => { setLoading(true); setReload((i) => i + 1); }}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transform-none">
            <RefreshCcw size={16} aria-hidden="true" /> به‌روزرسانی
          </button>
        </div>
      </section>
      {loading ? <p role="status" className="mt-8 text-sm font-bold text-slate-600">در حال دریافت وضعیت سهمیه‌ها...</p> : null}
      {error ? <div role="alert" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold leading-7 text-amber-900">{error}</div> : null}
      {data && workspace ? (
        <>
          {!data.v2LimitsEnforced ? <p className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-4 text-xs font-bold leading-7 text-blue-900">
            این محیط در حالت پیش‌نمایش است؛ سهمیه‌های V2 هنوز روی عملیات کاربر اعمال نمی‌شوند. ظرفیت‌های نمایش‌داده‌شده، وضعیت فعلی سیستم هستند.
          </p> : null}
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <AmountMeter label="اعضا و دعوت‌های در انتظار" used={workspace.managingMembers.used} limit={workspace.managingMembers.limit} suffix="نفر" />
            <AmountMeter label="فضای رسانه" used={workspace.storage.usedMiB} limit={workspace.storage.limitMiB} suffix="MiB" />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Crown, title: "پلن فضای کاری", value: data.workspacePlanKey },
              { icon: HardDrive, title: "رسانه هر محتوا", value: `${workspace.mediaMiBPerContent.toLocaleString("fa-IR")} MiB` },
              { icon: BarChart3, title: "آمار و خروجی", value: workspace.advancedAnalyticsAndExport ? "فعال" : "در پلن فعلی موجود نیست" },
              { icon: ShieldCheck, title: "واکنش اختصاصی", value: workspace.feedbackChoicesPerContent ? `${workspace.feedbackChoicesPerContent.toLocaleString("fa-IR")} گزینه` : "غیرفعال" },
            ].map(({ icon: Icon, title, value }) => (
              <article key={title} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
                <Icon className="text-violet-600" size={25} aria-hidden="true" />
                <p className="mt-3 text-xs font-bold text-slate-500">{title}</p>
                <strong className="mt-1 block text-sm font-black text-slate-900">{value}</strong>
              </article>
            ))}
          </div>
          {data.quotaWarning ? <p role="status" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold leading-7 text-amber-900">{data.quotaWarning}</p> : null}
          <div className="mt-7 flex flex-wrap gap-3 text-sm font-bold">
            <Link href="/me/workspaces" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-violet-700 px-5 py-2 text-white transition hover:bg-violet-800"><UsersRound size={17} /> مدیریت اعضا</Link>
            <Link href="/rawag-plus-preview" className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-200 px-5 py-2 text-violet-700 transition hover:bg-violet-50">مقایسه پلن‌ها</Link>
          </div>
          <FeedbackManager key={data.scope.workspaceId} workspaceId={data.scope.workspaceId} enabled={data.v2FeaturesEnabled} />
        </>
      ) : null}
    </div>
  );
}

