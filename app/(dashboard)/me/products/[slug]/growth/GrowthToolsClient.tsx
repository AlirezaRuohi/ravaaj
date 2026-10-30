"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  CircleAlert,
  Gift,
  Loader2,
  MessageSquareText,
  Pause,
  Play,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import type {
  GrowthToolGate,
  GrowthToolsManagerView,
} from "@/lib/revenue/growth-tools";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

const metricLabels: Record<string, string> = {
  valid_views: "بازدید معتبر",
  outbound_clicks: "کلیک خروجی",
  sessions: "نشست",
};

function withWorkspace(href: string, workspaceId: string) {
  const url = new URL(href, "https://ravaj.local");
  url.searchParams.set("workspace", workspaceId);
  return url.pathname + url.search;
}

export default function GrowthToolsClient({ initial }: { initial: GrowthToolsManagerView }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const hasUnreadFeedback = initial.unreadFeedbackCount > 0;

  function apiHref(query = "") {
    const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
    params.set("workspaceId", initial.workspaceId);
    const suffix = params.toString();
    return `/api/me/products/${encodeURIComponent(initial.product.slug)}/growth${suffix ? `?${suffix}` : ""}`;
  }

  useEffect(() => {
    if (!hasUnreadFeedback) return;
    const controller = new AbortController();
    void fetch(apiHref(), {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark-feedback-seen" }),
      signal: controller.signal,
    }).catch(() => undefined);
    return () => controller.abort();
    // initial is a server snapshot; workspace/slug changes remount this route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnreadFeedback, initial.product.slug, initial.workspaceId]);

  async function request(
    method: "POST" | "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    query = "",
  ) {
    setError("");
    setBusy(`${method}:${body?.tool ?? query}`);
    try {
      const response = await fetch(apiHref(query), {
        method,
        credentials: "include",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await response.json().catch(() => ({})) as { message?: string; ok?: boolean };
      if (!response.ok || ("ok" in data && data.ok === false)) throw new Error(data.message || "عملیات ناموفق بود.");
      router.refresh();
      showDashboardToast({
        type: "success",
        title: method === "POST" ? "ابزار رشد ثبت شد" : method === "DELETE" ? "ابزار رشد حذف شد" : "تنظیمات ابزار رشد به‌روز شد",
        description: data.message || undefined,
      });
      return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "عملیات ناموفق بود.";
      setError(message);
      showDashboardToast({ type: "error", title: "عملیات ابزار رشد انجام نشد", description: message });
      return false;
    } finally {
      setBusy("");
    }
  }

  function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!initial.gates.feedback.canCreateActive) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    void request("POST", {
      tool: "feedback",
      title: String(data.get("title") ?? ""),
      prompt: String(data.get("prompt") ?? ""),
      status: String(data.get("status") ?? "active"),
      allowAnonymous: true,
    }).then((ok) => {
      if (ok) form.reset();
    });
  }

  function submitAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!initial.gates.alert.canCreateActive) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const threshold = Number(data.get("threshold"));
    const windowDays = Number(data.get("windowDays"));
    const cooldownHours = Number(data.get("cooldownHours"));
    if (!Number.isSafeInteger(threshold) || threshold < 0 || ![1, 7, 30].includes(windowDays)
      || !Number.isSafeInteger(cooldownHours) || cooldownHours < 1 || cooldownHours > 168) {
      setError("آستانه، بازه و فاصله هشدار باید مقادیر عددی معتبر داشته باشند.");
      showDashboardToast({ type: "error", title: "مقادیر هشدار معتبر نیستند", description: "آستانه باید عدد صحیح نامنفی و فاصله هشدار بین ۱ تا ۱۶۸ ساعت باشد." });
      return;
    }
    void request("POST", {
      tool: "alert",
      metric: String(data.get("metric") ?? "valid_views"),
      operator: String(data.get("operator") ?? "gte"),
      threshold,
      windowDays,
      cooldownHours,
      status: String(data.get("status") ?? "active"),
    }).then((ok) => {
      if (ok) form.reset();
    });
  }

  function submitOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!initial.gates.offer.canCreateActive) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const startsRaw = String(data.get("startsAt") ?? "");
    const endsRaw = String(data.get("endsAt") ?? "");
    const startsAt = startsRaw ? new Date(startsRaw) : new Date();
    const endsAt = endsRaw ? new Date(endsRaw) : null;
    if (!Number.isFinite(startsAt.getTime()) || !endsAt || !Number.isFinite(endsAt.getTime())) {
      setError("زمان شروع یا پایان پیشنهاد معتبر نیست.");
      showDashboardToast({ type: "error", title: "زمان پیشنهاد معتبر نیست", description: "زمان شروع و پایان را بررسی کن." });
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
      status: String(data.get("status") ?? "active"),
    }).then((ok) => {
      if (ok) form.reset();
    });
  }

  const revenueHref = withWorkspace("/me/revenue?view=pro", initial.workspaceId);
  const analyticsHref = withWorkspace(
    `/me/products/${encodeURIComponent(initial.product.slug)}/analytics`,
    initial.workspaceId,
  );
  const editHref = withWorkspace(
    `/creator/products/${encodeURIComponent(initial.product.slug)}/edit`,
    initial.workspaceId,
  );

  return (
    <main dir="rtl" className="w-full">
      <div className="w-full">
        <DashboardPageHeader
          eyebrow="رشد محصول"
          title={`ابزارهای رشد · ${initial.product.title}`}
          subtitle="بازخورد مستقیم، هشدار عملکرد و پیشنهادهای ویژه را با quota واقعی همین هویت مدیریت کن."
          icon={MessageSquareText}
          actions={(
            <>
              <span className="inline-flex h-11 items-center rounded-xl bg-violet-100 px-3 text-xs font-black text-violet-800">
                {initial.plan.name}
              </span>
              <Link
                href={analyticsHref}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline"
              >
                <BarChart3 className="h-4 w-4" />
                تحلیل محصول
              </Link>
              <Link
                href={editHref}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-50 px-4 text-xs font-black text-violet-700 no-underline"
              >
                ویرایش محصول
              </Link>
            </>
          )}
        />

        {initial.plan.key !== "pro" ? (
          <div className="mt-4 rounded-[24px] border border-violet-200 bg-gradient-to-l from-violet-50 to-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-slate-950">
                  فرم بازخورد و هشدار عملکرد با رواج پلاس
                </p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-600">
                  در پلن رایگان یک پیشنهاد ویژه فعال برای هر محصول در دسترس است. موارد فعلی با تغییر پلن حذف نمی‌شوند.
                </p>
              </div>
              {initial.purchase.saleAllowed ? (
                <Link
                  href={revenueHref}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white no-underline"
                >
                  مشاهده و خرید رواج پلاس
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              ) : (
                <p className="max-w-xs text-xs font-black leading-6 text-slate-500">
                  خرید رواج پلاس فعلاً در دسترس نیست؛ امکانات فعلی و موارد موجود را همچنان می‌توانی مدیریت کنی.
                </p>
              )}
            </div>
          </div>
        ) : null}

        {!initial.schemaReady ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-900">
            اطلاعات ابزارهای رشد فعلاً در دسترس نیست. داده نمونه نمایش داده نمی‌شود؛ کمی بعد دوباره تلاش کن.
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-black leading-6 text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="mt-5 grid gap-5 xl:grid-cols-3">
          <ToolCard
            icon={MessageSquareText}
            title="فرم بازخورد"
            usage={initial.usage.feedbackForms}
            limit={initial.limits.feedbackForms}
          >
            <GateNotice gate={initial.gates.feedback} purchase={initial.purchase} revenueHref={revenueHref} />
            <form onSubmit={submitFeedback} className="mt-3 space-y-3">
              <fieldset disabled={!initial.gates.feedback.canCreateActive || busy.startsWith("POST:feedback")} className="space-y-3 disabled:opacity-60">
                <Input name="title" minLength={3} maxLength={120} placeholder="مثلاً تجربه استفاده از محصول" required />
                <Textarea name="prompt" minLength={3} maxLength={1000} placeholder="چه چیزی را دوست داری از کاربران بپرسی؟" required />
                <StatusSelect />
                <SubmitButton busy={busy.startsWith("POST:feedback")} disabled={!initial.gates.feedback.canCreateActive}>
                  ساخت فرم
                </SubmitButton>
              </fieldset>
            </form>
            <div className="mt-4 space-y-2">
              {initial.feedbackForms.map((form) => (
                <ManagedRow
                  key={form.id}
                  title={form.title}
                  meta={`${form.responseCount.toLocaleString("fa-IR")} پاسخ · ${form.status === "active" ? "فعال" : "متوقف"}`}
                >
                  <ToggleButtons
                    tool="feedback"
                    id={form.id}
                    status={form.status}
                    gate={initial.gates.feedback}
                    request={request}
                  />
                </ManagedRow>
              ))}
              {!initial.feedbackForms.length && initial.schemaReady ? (
                <EmptyManagedState>هنوز فرم بازخوردی برای این محصول ساخته نشده است.</EmptyManagedState>
              ) : null}
            </div>
          </ToolCard>

          <ToolCard
            icon={BellRing}
            title="هشدار عملکرد"
            usage={initial.usage.performanceAlerts}
            limit={initial.limits.performanceAlerts}
          >
            <GateNotice gate={initial.gates.alert} purchase={initial.purchase} revenueHref={revenueHref} />
            <form onSubmit={submitAlert} className="mt-3 space-y-3">
              <fieldset disabled={!initial.gates.alert.canCreateActive || busy.startsWith("POST:alert")} className="space-y-3 disabled:opacity-60">
                <select name="metric" className={fieldClass}>
                  <option value="valid_views">بازدید معتبر</option>
                  <option value="outbound_clicks">کلیک خروجی</option>
                  <option value="sessions">نشست</option>
                </select>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select name="operator" className={fieldClass}>
                    <option value="gte">بیشتر یا مساوی</option>
                    <option value="lte">کمتر یا مساوی</option>
                  </select>
                  <Input name="threshold" type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" placeholder="آستانه" required />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <select name="windowDays" defaultValue="7" className={fieldClass}>
                    <option value="1">۱ روز</option>
                    <option value="7">۷ روز</option>
                    <option value="30">۳۰ روز</option>
                  </select>
                  <Input name="cooldownHours" type="number" min="1" max="168" step="1" defaultValue="24" placeholder="فاصله هشدار (ساعت)" required />
                </div>
                <StatusSelect />
                <SubmitButton busy={busy.startsWith("POST:alert")} disabled={!initial.gates.alert.canCreateActive}>
                  ساخت هشدار
                </SubmitButton>
              </fieldset>
            </form>
            <div className="mt-4 space-y-2">
              {initial.alerts.map((rule) => (
                <ManagedRow
                  key={rule.id}
                  title={`${metricLabels[rule.metric] ?? rule.metric} · ${rule.operator === "gte" ? "≥" : "≤"} ${rule.threshold.toLocaleString("fa-IR")}`}
                  meta={`${rule.windowDays.toLocaleString("fa-IR")} روز · آخرین مقدار: ${rule.lastValue == null ? "—" : rule.lastValue.toLocaleString("fa-IR")}`}
                >
                  <ToggleButtons
                    tool="alert"
                    id={rule.id}
                    status={rule.status}
                    gate={initial.gates.alert}
                    request={request}
                  />
                </ManagedRow>
              ))}
              {!initial.alerts.length && initial.schemaReady ? (
                <EmptyManagedState>هنوز قانون هشداری برای این محصول ساخته نشده است.</EmptyManagedState>
              ) : null}
            </div>
          </ToolCard>

          <ToolCard
            icon={Gift}
            title="پیشنهاد ویژه"
            usage={initial.usage.specialOffers}
            limit={initial.limits.specialOffers}
          >
            <GateNotice gate={initial.gates.offer} purchase={initial.purchase} revenueHref={revenueHref} />
            <form onSubmit={submitOffer} className="mt-3 space-y-3">
              <fieldset disabled={!initial.gates.offer.canCreateActive || busy.startsWith("POST:offer")} className="space-y-3 disabled:opacity-60">
                <Input name="title" minLength={3} maxLength={140} placeholder="مثلاً ۲۰٪ تخفیف لانچ" required />
                <Textarea name="description" maxLength={1000} placeholder="توضیح کوتاه پیشنهاد" />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input name="ctaLabel" maxLength={80} placeholder="متن دکمه" />
                  <Input name="ctaUrl" type="url" maxLength={1000} placeholder="https://..." />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="text-[11px] font-black text-slate-500">
                    شروع
                    <Input name="startsAt" type="datetime-local" />
                  </label>
                  <label className="text-[11px] font-black text-slate-500">
                    پایان
                    <Input name="endsAt" type="datetime-local" required />
                  </label>
                </div>
                <StatusSelect />
                <SubmitButton busy={busy.startsWith("POST:offer")} disabled={!initial.gates.offer.canCreateActive}>
                  ساخت پیشنهاد
                </SubmitButton>
              </fieldset>
            </form>
            <div className="mt-4 space-y-2">
              {initial.offers.map((offer) => (
                <ManagedRow
                  key={offer.id}
                  title={offer.title}
                  meta={`تا ${new Date(offer.endsAt).toLocaleDateString("fa-IR")} · ${offer.status === "active" ? "فعال" : offer.status === "paused" ? "متوقف" : offer.status}`}
                >
                  <ToggleButtons
                    tool="offer"
                    id={offer.id}
                    status={offer.status}
                    gate={initial.gates.offer}
                    request={request}
                  />
                </ManagedRow>
              ))}
              {!initial.offers.length && initial.schemaReady ? (
                <EmptyManagedState>هنوز پیشنهاد ویژه‌ای برای این محصول ساخته نشده است.</EmptyManagedState>
              ) : null}
            </div>
          </ToolCard>
        </div>

        <section className="mt-5 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
          <h2 className="font-black text-slate-950">آخرین بازخوردها</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {initial.feedbackResponses.length ? (
              initial.feedbackResponses.map((response) => (
                <article key={response.id} className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-black text-violet-800">{response.formTitle}</p>
                    <div className="flex items-center gap-2">
                      {response.seenAt === null ? (
                        <span className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-black text-violet-700">
                          جدید
                        </span>
                      ) : null}
                      <span className="text-[11px] font-bold text-slate-400">
                        {new Date(response.createdAt).toLocaleDateString("fa-IR")}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs font-bold text-slate-600">
                    {response.rating ? `امتیاز: ${response.rating.toLocaleString("fa-IR")} از ۵` : "بدون امتیاز"}
                  </p>
                  {response.message ? (
                    <p className="mt-2 text-sm font-semibold leading-7 text-slate-700">{response.message}</p>
                  ) : null}
                </article>
              ))
            ) : initial.schemaReady ? (
              <p className="text-xs font-bold text-slate-400">هنوز بازخوردی ثبت نشده است.</p>
            ) : (
              <p className="text-xs font-bold text-amber-700">وضعیت بازخوردها فعلاً قابل دریافت نیست.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

const fieldClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:bg-slate-50 sm:text-xs";

function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={fieldClass} />;
}

function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className="min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-base font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:bg-slate-50 sm:text-xs"
    />
  );
}

function StatusSelect() {
  return (
    <select name="status" defaultValue="active" className={fieldClass}>
      <option value="active">فعال</option>
      <option value="paused">ذخیره به‌صورت متوقف</option>
    </select>
  );
}

function SubmitButton({
  children,
  busy,
  disabled,
}: {
  children: ReactNode;
  busy: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || busy}
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

function ToolCard({
  icon: Icon,
  title,
  usage,
  limit,
  children,
}: {
  icon: LucideIcon;
  title: string;
  usage: number | null;
  limit: number;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[24px] border border-violet-100 bg-white p-4 sm:rounded-[28px] sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <Icon className="h-4 w-4" />
          </span>
          <h2 className="font-black text-slate-950">{title}</h2>
        </div>
        <span className="text-[11px] font-black text-slate-400">
          {usage === null ? "نامشخص" : usage.toLocaleString("fa-IR")} / {limit.toLocaleString("fa-IR")}
        </span>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function GateNotice({
  gate,
  purchase,
  revenueHref,
}: {
  gate: GrowthToolGate;
  purchase: GrowthToolsManagerView["purchase"];
  revenueHref: string;
}) {
  if (gate.reason === "available") return null;

  const tone = gate.reason === "schema"
    ? "border-amber-200 bg-amber-50 text-amber-800"
    : gate.reason === "quota"
      ? "border-orange-200 bg-orange-50 text-orange-800"
      : "border-violet-200 bg-violet-50 text-violet-800";

  return (
    <div className={`rounded-2xl border p-3 text-[11px] font-bold leading-6 ${tone}`}>
      <div className="flex items-start gap-2">
        <CircleAlert className="mt-1 h-4 w-4 shrink-0" />
        <div className="min-w-0">
          <p>{gate.message}</p>
          {gate.reason === "plan" ? (
            purchase.saleAllowed ? (
              <Link href={revenueHref} className="mt-2 inline-flex font-black text-violet-700 no-underline hover:underline">
                مدیریت و خرید رواج پلاس
              </Link>
            ) : (
              <p className="mt-1 font-black">خرید رواج پلاس فعلاً در دسترس نیست.</p>
            )
          ) : null}
          {gate.reason === "quota" ? (
            <p className="mt-1">توقف یا آرشیو مورد موجود همچنان مجاز است؛ داده قبلی حذف نمی‌شود.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ManagedRow({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 p-3">
      <p className="text-xs font-black text-slate-800">{title}</p>
      <p className="mt-1 text-[11px] font-bold text-slate-400">{meta}</p>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function EmptyManagedState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-slate-50 p-3 text-[11px] font-bold leading-5 text-slate-500">
      {children}
    </p>
  );
}

function ToggleButtons({
  tool,
  id,
  status,
  gate,
  request,
}: {
  tool: "feedback" | "alert" | "offer";
  id: string;
  status: string;
  gate: GrowthToolGate;
  request: (
    method: "POST" | "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    query?: string,
  ) => Promise<boolean>;
}) {
  const active = status === "active";
  const activationBlocked = !active && !gate.canCreateActive;

  return (
    <>
      <button
        type="button"
        disabled={activationBlocked}
        title={activationBlocked ? gate.message : undefined}
        onClick={() => void request("PATCH", { tool, id, status: active ? "paused" : "active" })}
        className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        {active ? "توقف" : "فعال‌سازی"}
      </button>
      <button
        type="button"
        onClick={() => void request("DELETE", undefined, `?tool=${tool}&id=${encodeURIComponent(id)}`)}
        className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-black text-rose-700"
      >
        <Trash2 className="h-3.5 w-3.5" />
        آرشیو
      </button>
    </>
  );
}
