"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import {
  ArrowRight,
  BellRing,
  Gift,
  Loader2,
  MessageSquareText,
  Pause,
  Play,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { GrowthToolsManagerView } from "@/lib/revenue/growth-tools";

const metricLabels: Record<string, string> = {
  valid_views: "بازدید معتبر",
  outbound_clicks: "کلیک خروجی",
  sessions: "نشست",
};

export default function GrowthToolsClient({ initial }: { initial: GrowthToolsManagerView }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const hasUnreadFeedback = initial.feedbackResponses.some((response) => response.seenAt === null);

  useEffect(() => {
    if (!hasUnreadFeedback) return;
    const controller = new AbortController();
    void fetch(
      `/api/me/products/${encodeURIComponent(initial.product.slug)}/growth`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-feedback-seen" }),
        signal: controller.signal,
      },
    ).catch(() => undefined);
    return () => controller.abort();
  }, [hasUnreadFeedback, initial.product.slug]);

  async function request(method: "POST" | "PATCH" | "DELETE", body?: Record<string, unknown>, query = "") {
    setError("");
    setBusy(`${method}:${body?.tool ?? query}`);
    try {
      const response = await fetch(
        `/api/me/products/${encodeURIComponent(initial.product.slug)}/growth${query}`,
        {
          method,
          credentials: "include",
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "عملیات ناموفق بود.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "عملیات ناموفق بود.");
    } finally {
      setBusy("");
    }
  }

  function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void request("POST", {
      tool: "feedback",
      title: String(data.get("title") ?? ""),
      prompt: String(data.get("prompt") ?? ""),
      status: String(data.get("status") ?? "paused"),
      allowAnonymous: true,
    }).then(() => form.reset());
  }

  function submitAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void request("POST", {
      tool: "alert",
      metric: String(data.get("metric") ?? "valid_views"),
      operator: String(data.get("operator") ?? "gte"),
      threshold: Number(data.get("threshold")),
      windowDays: Number(data.get("windowDays")),
      cooldownHours: Number(data.get("cooldownHours")),
      status: String(data.get("status") ?? "paused"),
    }).then(() => form.reset());
  }

  function submitOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const startsRaw = String(data.get("startsAt") ?? "");
    const endsRaw = String(data.get("endsAt") ?? "");
    const startsAt = startsRaw ? new Date(startsRaw) : new Date();
    const endsAt = endsRaw ? new Date(endsRaw) : null;
    if (!Number.isFinite(startsAt.getTime()) || !endsAt || !Number.isFinite(endsAt.getTime())) {
      setError("زمان شروع یا پایان پیشنهاد معتبر نیست.");
      return;
    }
    void request("POST", {
      tool: "offer",
      title: String(data.get("title") ?? ""),
      description: String(data.get("description") ?? ""),
      ctaLabel: String(data.get("ctaLabel") ?? ""),
      ctaUrl: String(data.get("ctaUrl") ?? ""),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      status: String(data.get("status") ?? "paused"),
    }).then(() => form.reset());
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-[#fbf9ff] px-4 py-7 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/creator/products/${encodeURIComponent(initial.product.slug)}/edit`} className="inline-flex items-center gap-1 text-xs font-black text-violet-700 no-underline">
            <ArrowRight className="h-4 w-4" /> ویرایش محصول
          </Link>
          <span className="rounded-xl bg-violet-100 px-3 py-2 text-xs font-black text-violet-800">{initial.plan.name}</span>
        </div>

        <header className="mt-4 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-7">
          <h1 className="text-2xl font-black text-slate-950">ابزارهای رشد · {initial.product.title}</h1>
          <p className="mt-2 text-sm font-bold leading-7 text-slate-500">بازخورد مستقیم، هشدار عملکرد و پیشنهادهای ویژه را از یک جا مدیریت کن.</p>
        </header>

        {initial.plan.key !== "pro" ? (
          <div className="mt-4 rounded-[24px] border border-violet-200 bg-gradient-to-l from-violet-50 to-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-slate-950">فرم بازخورد و هشدار عملکرد با رواج پلاس</p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-600">
                  در پلن رایگان پیشنهاد ویژه محدود در دسترس است؛ فرم بازخورد، هشدارهای عملکرد و سقف‌های بالاتر با Plus فعال می‌شوند.
                </p>
              </div>
              <Link href="/me/revenue?view=pro" className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-violet-700 px-4 text-xs font-black text-white no-underline">
                مشاهده رواج پلاس
              </Link>
            </div>
          </div>
        ) : null}

        {!initial.schemaReady ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-900">
            مدل دیتابیس فاز ۳ در این Preview هنوز migrate نشده است. در Production migration قبل از انتشار اجرا می‌شود.
          </div>
        ) : null}
        {error ? <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-black text-rose-700">{error}</div> : null}

        <div className="mt-5 grid gap-5 xl:grid-cols-3">
          <ToolCard icon={MessageSquareText} title="فرم بازخورد" usage={initial.usage.feedbackForms} limit={initial.limits.feedbackForms}>
            <form onSubmit={submitFeedback} className="space-y-3">
              <Input name="title" placeholder="مثلاً تجربه استفاده از محصول" required />
              <Textarea name="prompt" placeholder="چه چیزی را دوست داری از کاربران بپرسی؟" required />
              <StatusSelect />
              <SubmitButton busy={busy.startsWith("POST:feedback")} disabled={!initial.schemaReady}>ساخت فرم</SubmitButton>
            </form>
            <div className="mt-4 space-y-2">
              {initial.feedbackForms.map((form) => (
                <ManagedRow key={form.id} title={form.title} meta={`${form.responseCount.toLocaleString("fa-IR")} پاسخ · ${form.status === "active" ? "فعال" : "متوقف"}`}>
                  <ToggleButtons tool="feedback" id={form.id} status={form.status} request={request} />
                </ManagedRow>
              ))}
            </div>
          </ToolCard>

          <ToolCard icon={BellRing} title="هشدار عملکرد" usage={initial.usage.performanceAlerts} limit={initial.limits.performanceAlerts}>
            <form onSubmit={submitAlert} className="space-y-3">
              <select name="metric" className={fieldClass}><option value="valid_views">بازدید معتبر</option><option value="outbound_clicks">کلیک خروجی</option><option value="sessions">نشست</option></select>
              <div className="grid grid-cols-2 gap-2">
                <select name="operator" className={fieldClass}><option value="gte">بیشتر یا مساوی</option><option value="lte">کمتر یا مساوی</option></select>
                <Input name="threshold" type="number" min="0" step="1" placeholder="آستانه" required />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select name="windowDays" defaultValue="7" className={fieldClass}><option value="1">۱ روز</option><option value="7">۷ روز</option><option value="30">۳۰ روز</option></select>
                <Input name="cooldownHours" type="number" min="1" max="168" defaultValue="24" placeholder="فاصله هشدار (ساعت)" />
              </div>
              <StatusSelect />
              <SubmitButton busy={busy.startsWith("POST:alert")} disabled={!initial.schemaReady}>ساخت هشدار</SubmitButton>
            </form>
            <div className="mt-4 space-y-2">
              {initial.alerts.map((rule) => (
                <ManagedRow
                  key={rule.id}
                  title={`${metricLabels[rule.metric] ?? rule.metric} · ${rule.operator === "gte" ? "≥" : "≤"} ${rule.threshold.toLocaleString("fa-IR")}`}
                  meta={`${rule.windowDays.toLocaleString("fa-IR")} روز · آخرین مقدار: ${rule.lastValue == null ? "—" : rule.lastValue.toLocaleString("fa-IR")}`}
                >
                  <ToggleButtons tool="alert" id={rule.id} status={rule.status} request={request} />
                </ManagedRow>
              ))}
            </div>
          </ToolCard>

          <ToolCard icon={Gift} title="پیشنهاد ویژه" usage={initial.usage.specialOffers} limit={initial.limits.specialOffers}>
            <form onSubmit={submitOffer} className="space-y-3">
              <Input name="title" placeholder="مثلاً ۲۰٪ تخفیف لانچ" required />
              <Textarea name="description" placeholder="توضیح کوتاه پیشنهاد" />
              <div className="grid grid-cols-2 gap-2">
                <Input name="ctaLabel" placeholder="متن دکمه" />
                <Input name="ctaUrl" type="url" placeholder="https://..." />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] font-black text-slate-500">شروع<Input name="startsAt" type="datetime-local" /></label>
                <label className="text-[11px] font-black text-slate-500">پایان<Input name="endsAt" type="datetime-local" required /></label>
              </div>
              <StatusSelect />
              <SubmitButton busy={busy.startsWith("POST:offer")} disabled={!initial.schemaReady}>ساخت پیشنهاد</SubmitButton>
            </form>
            <div className="mt-4 space-y-2">
              {initial.offers.map((offer) => (
                <ManagedRow key={offer.id} title={offer.title} meta={`تا ${new Date(offer.endsAt).toLocaleDateString("fa-IR")} · ${offer.status}`}>
                  <ToggleButtons tool="offer" id={offer.id} status={offer.status} request={request} />
                </ManagedRow>
              ))}
            </div>
          </ToolCard>
        </div>

        <section className="mt-5 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
          <h2 className="font-black text-slate-950">آخرین بازخوردها</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {initial.feedbackResponses.length ? initial.feedbackResponses.map((response) => (
              <article key={response.id} className="rounded-2xl bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-black text-violet-800">{response.formTitle}</p>
                  <div className="flex items-center gap-2">
                    {response.seenAt === null ? (
                      <span className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-black text-violet-700">جدید</span>
                    ) : null}
                    <span className="text-[11px] font-bold text-slate-400">{new Date(response.createdAt).toLocaleDateString("fa-IR")}</span>
                  </div>
                </div>
                <p className="mt-2 text-xs font-bold text-slate-600">{response.rating ? `امتیاز: ${response.rating.toLocaleString("fa-IR")} از ۵` : "بدون امتیاز"}</p>
                {response.message ? <p className="mt-2 text-sm font-semibold leading-7 text-slate-700">{response.message}</p> : null}
              </article>
            )) : <p className="text-xs font-bold text-slate-400">هنوز بازخوردی ثبت نشده است.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}

const fieldClass = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100";

function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={fieldClass} />;
}
function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className="min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />;
}
function StatusSelect() {
  return <select name="status" defaultValue="active" className={fieldClass}><option value="active">فعال</option><option value="paused">متوقف</option></select>;
}
function SubmitButton({ children, busy, disabled }: { children: ReactNode; busy: boolean; disabled?: boolean }) {
  return <button disabled={disabled || busy} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-40">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{children}</button>;
}
function ToolCard({ icon: Icon, title, usage, limit, children }: { icon: LucideIcon; title: string; usage: number; limit: number; children: ReactNode }) {
  return <section className="rounded-[28px] border border-violet-100 bg-white p-5"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-4 w-4" /></span><h2 className="font-black text-slate-950">{title}</h2></div><span className="text-[11px] font-black text-slate-400">{usage.toLocaleString("fa-IR")} / {limit.toLocaleString("fa-IR")}</span></div><div className="mt-4">{children}</div></section>;
}
function ManagedRow({ title, meta, children }: { title: string; meta: string; children: ReactNode }) {
  return <div className="rounded-2xl border border-slate-100 p-3"><p className="text-xs font-black text-slate-800">{title}</p><p className="mt-1 text-[11px] font-bold text-slate-400">{meta}</p><div className="mt-3 flex flex-wrap gap-2">{children}</div></div>;
}
function ToggleButtons({ tool, id, status, request }: { tool: "feedback" | "alert" | "offer"; id: string; status: string; request: (method: "POST" | "PATCH" | "DELETE", body?: Record<string, unknown>, query?: string) => Promise<void> }) {
  const active = status === "active";
  return <>
    <button type="button" onClick={() => void request("PATCH", { tool, id, status: active ? "paused" : "active" })} className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1.5 text-[11px] font-black text-violet-700">{active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{active ? "توقف" : "فعال‌سازی"}</button>
    <button type="button" onClick={() => void request("DELETE", undefined, `?tool=${tool}&id=${encodeURIComponent(id)}`)} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-black text-rose-700"><Trash2 className="h-3.5 w-3.5" /> آرشیو</button>
  </>;
}
