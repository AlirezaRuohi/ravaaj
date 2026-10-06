"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertCircle,
  Bell,
  Check,
  ChevronDown,
  LoaderCircle,
  Mail,
  MessageSquareOff,
  Smartphone,
} from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { PushDeviceManager } from "@/components/notifications/PushDeviceManager";

type Channel = "in_app" | "email" | "push" | "sms";
type EditableChannel = Exclude<Channel, "sms">;
type Override = "on" | "off" | "inherit";
type QuietHours = {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
  channels: { email: boolean; push: boolean };
};
type Settings = {
  version: 2;
  channels: Record<Channel, boolean>;
  categories: Record<string, Partial<Record<Channel, Override>>>;
  events: Record<string, Partial<Record<Channel, Override>>>;
  quietHours: QuietHours;
  pushDetailMode: "private" | "title";
};
type Category = { key: string; events: Array<{ type: string; label: string }> };
type Payload = {
  settings: Settings;
  etag: number;
  catalog: Category[];
  capabilities: {
    verifiedEmail: boolean;
    email: string | null;
    activePushDevices: number;
    pushServerConfigured: boolean;
    smsAvailable: boolean;
  };
};
type SaveResult = Partial<Payload> & {
  code?: string;
  message?: string;
  title?: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  admin_operations: "عملیات مدیریتی",
  content_review: "نتیجهٔ بررسی محتوای من",
  payments_rewards: "پرداخت و پاداش",
  support: "پشتیبانی",
  subscription_access: "اشتراک و دسترسی",
  account_security: "امنیت حساب",
  activity_digest: "فعالیت‌ها و جمع‌بندی اختیاری",
};

const CHANNEL_LABELS: Record<EditableChannel, string> = {
  in_app: "داخل رواج",
  email: "ایمیل",
  push: "اعلان دستگاه",
};

const OVERRIDE_OPTIONS: Override[] = ["inherit", "on", "off"];

function cloneQuietHours(value: QuietHours): QuietHours {
  return {
    ...value,
    channels: { ...value.channels },
  };
}

function validClock(value: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validTimeZone(value: string) {
  if (!value.trim() || value.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function quietHoursErrors(value: QuietHours) {
  const errors: Partial<Record<"start" | "end" | "timezone", string>> = {};
  if (!validClock(value.start)) errors.start = "ساعت شروع کامل و معتبر وارد کن.";
  if (!validClock(value.end)) errors.end = "ساعت پایان کامل و معتبر وارد کن.";
  if (!validTimeZone(value.timezone)) errors.timezone = "منطقه زمانی معتبر مثل Asia/Tehran وارد کن.";
  return errors;
}

function equalQuietHours(a: QuietHours, b: QuietHours) {
  return a.enabled === b.enabled
    && a.start === b.start
    && a.end === b.end
    && a.timezone === b.timezone
    && a.channels.email === b.channels.email
    && a.channels.push === b.channels.push;
}

function OverrideSelector({
  value,
  inheritLabel,
  disabled,
  label,
  onChange,
}: {
  value: Override;
  inheritLabel: string;
  disabled: boolean;
  label: string;
  onChange: (value: Override) => void;
}) {
  const labels: Record<Override, string> = {
    inherit: inheritLabel,
    on: "روشن",
    off: "خاموش",
  };

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, option: Override) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const index = OVERRIDE_OPTIONS.indexOf(option);
    const forward = event.key === "ArrowLeft" || event.key === "ArrowDown";
    const nextIndex = forward
      ? (index + 1) % OVERRIDE_OPTIONS.length
      : (index - 1 + OVERRIDE_OPTIONS.length) % OVERRIDE_OPTIONS.length;
    const next = OVERRIDE_OPTIONS[nextIndex];
    onChange(next);
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[nextIndex]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-3 gap-1 rounded-[14px] border border-slate-200 bg-slate-50 p-1"
    >
      {OVERRIDE_OPTIONS.map((option) => {
        const selected = option === value;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option)}
            onKeyDown={(event) => handleKeyDown(event, option)}
            className={[
              "min-h-11 cursor-pointer rounded-[11px] px-2 py-2 text-center text-[11px] font-black transition-all duration-200 ease-out",
              "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
              "disabled:cursor-not-allowed disabled:opacity-45",
              selected
                ? option === "on"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : option === "off"
                    ? "bg-slate-700 text-white shadow-sm"
                    : "bg-violet-700 text-white shadow-sm"
                : "bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:scale-[0.98] motion-reduce:active:scale-100",
            ].join(" ")}
          >
            {selected ? <Check className="mx-auto mb-1 h-3.5 w-3.5" aria-hidden="true" /> : null}
            {labels[option]}
          </button>
        );
      })}
    </div>
  );
}

export function NotificationSettingsV2Panel({ scope = "user" }: { scope?: "user" | "admin" }) {
  const searchParams = useSearchParams();
  const endpoint = scope === "admin" ? "/api/admin/notification-settings" : "/api/me/notification-settings";
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>("content_review");
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [quietDraft, setQuietDraft] = useState<QuietHours>({
    enabled: false,
    start: "22:00",
    end: "08:00",
    timezone: "Asia/Tehran",
    channels: { email: true, push: true },
  });
  const [quietErrors, setQuietErrors] = useState<Partial<Record<"start" | "end" | "timezone", string>>>({});

  const dataRef = useRef<Payload | null>(null);
  const confirmedRef = useRef<Payload | null>(null);
  const inFlightRef = useRef(false);
  const reloadAfterSaveRef = useRef(false);
  const loadSequenceRef = useRef(0);

  const applyAuthoritative = useCallback((next: Payload) => {
    confirmedRef.current = next;
    dataRef.current = next;
    setData(next);
    setQuietDraft(cloneQuietHours(next.settings.quietHours));
    setQuietErrors({});
  }, []);

  const load = useCallback(async (options?: { preserveFeedback?: boolean }) => {
    if (inFlightRef.current) {
      reloadAfterSaveRef.current = true;
      return;
    }
    const sequence = ++loadSequenceRef.current;
    if (!dataRef.current) setLoading(true);
    try {
      const response = await fetch(endpoint, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("دریافت تنظیمات اعلان انجام نشد.");
      const payload = await response.json() as Payload;
      if (sequence !== loadSequenceRef.current) return;
      applyAuthoritative(payload);
      if (!options?.preserveFeedback) setFeedback(null);
    } catch (error) {
      if (sequence !== loadSequenceRef.current) return;
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "دریافت تنظیمات اعلان انجام نشد.",
      });
    } finally {
      if (sequence === loadSequenceRef.current) setLoading(false);
    }
  }, [applyAuthoritative, endpoint]);

  useEffect(() => scheduleEffectTask(() => load()), [load]);

  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener("ravaj:notification-settings-refresh", refresh);
    return () => window.removeEventListener("ravaj:notification-settings-refresh", refresh);
  }, [load]);

  async function save(
    patch: Record<string, unknown>,
    key: string,
    optimistic: (current: Payload) => Payload,
  ) {
    const current = dataRef.current;
    if (!current || inFlightRef.current) return false;

    const previous = confirmedRef.current ?? current;
    const next = optimistic(current);
    inFlightRef.current = true;
    dataRef.current = next;
    setData(next);
    setBusyKey(key);
    setFeedback(null);

    let needsResync = false;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ etag: previous.etag, patch }),
      });
      const result = await response.json().catch(() => ({})) as SaveResult;

      if (!response.ok) {
        if (
          response.status === 409
          && result.code === "PREFERENCE_CONFLICT"
          && result.settings
          && typeof result.etag === "number"
        ) {
          applyAuthoritative({ ...previous, settings: result.settings, etag: result.etag });
          setFeedback({
            type: "info",
            text: result.message || "نسخه تازه تنظیمات از سرور دریافت شد. تغییرت را دوباره اعمال کن.",
          });
          return false;
        }

        applyAuthoritative(previous);
        setFeedback({
          type: "error",
          text: result.message || "تغییرات ذخیره نشد و آخرین وضعیت معتبر برگردانده شد.",
        });
        needsResync = response.status >= 500;
        return false;
      }

      const confirmed: Payload = {
        ...next,
        settings: result.settings ?? next.settings,
        etag: typeof result.etag === "number" ? result.etag : next.etag,
      };
      applyAuthoritative(confirmed);
      setFeedback({ type: "success", text: result.message || "تنظیمات اعلان ذخیره شد." });
      return true;
    } catch {
      applyAuthoritative(previous);
      needsResync = true;
      setFeedback({
        type: "error",
        text: "اتصال با سرور برقرار نشد؛ وضعیت قبلی برگردانده شد و دوباره همگام می‌شود.",
      });
      return false;
    } finally {
      inFlightRef.current = false;
      setBusyKey(null);
      if (needsResync || reloadAfterSaveRef.current) {
        reloadAfterSaveRef.current = false;
        void load({ preserveFeedback: true });
      }
    }
  }

  function updateQuietDraft(next: QuietHours) {
    setQuietDraft(next);
    const errors = quietHoursErrors(next);
    setQuietErrors(errors);
    return errors;
  }

  function persistQuietDraft(next: QuietHours, key: string) {
    const errors = updateQuietDraft(next);
    if (Object.keys(errors).length > 0) return;
    const current = dataRef.current;
    if (!current || equalQuietHours(next, current.settings.quietHours)) return;
    void save(
      { quietHours: next },
      key,
      (payload) => ({
        ...payload,
        settings: { ...payload.settings, quietHours: cloneQuietHours(next) },
      }),
    );
  }

  const categoryRows = useMemo(
    () => (data?.catalog ?? []).filter((category) => CATEGORY_LABELS[category.key]),
    [data?.catalog],
  );

  const verifyEmailHref = useMemo(() => {
    if (scope !== "user") return null;
    const params = new URLSearchParams();
    params.set("view", "account");
    params.set("accountTab", "profile");
    const workspace = searchParams.get("workspace")?.trim();
    if (workspace) params.set("workspace", workspace);
    return `/me?${params.toString()}`;
  }, [scope, searchParams]);

  if (loading && !data) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="در حال بارگذاری تنظیمات اعلان">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-[24px] border border-violet-100 bg-white/70 motion-reduce:animate-none"
          />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-[24px] border border-rose-100 bg-white p-5 text-right shadow-[0_14px_40px_rgba(76,29,149,0.05)]">
        <div role="alert" className="flex items-start gap-3 text-sm font-bold leading-7 text-rose-700">
          <AlertCircle className="mt-1 h-5 w-5 shrink-0" />
          <span>{feedback?.text || "تنظیمات اعلان در دسترس نیست."}</span>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 min-h-11 cursor-pointer rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition-colors duration-200 hover:bg-violet-800 active:bg-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  const channelCards = [
    {
      key: "in_app" as const,
      title: "داخل رواج",
      description: "اعلان‌ها همیشه در مرکز اعلان حسابت قابل پیگیری هستند.",
      icon: Bell,
      disabled: false,
    },
    {
      key: "email" as const,
      title: "ایمیل",
      description: data.capabilities.verifiedEmail
        ? `ارسال به ${data.capabilities.email || "ایمیل تأییدشدهٔ حساب"}`
        : "برای فعال‌کردن این روش، ابتدا ایمیل حسابت را تأیید کن.",
      icon: Mail,
      disabled: !data.capabilities.verifiedEmail,
    },
    {
      key: "push" as const,
      title: "اعلان روی دستگاه",
      description: data.capabilities.activePushDevices > 0
        ? `${data.capabilities.activePushDevices.toLocaleString("fa-IR")} دستگاه فعال؛ از بخش دستگاه‌ها می‌توانی آن‌ها را مدیریت کنی.`
        : "برای دریافت اعلان فوری، پایین همین صفحه این دستگاه را فعال کن.",
      icon: Smartphone,
      disabled: false,
    },
  ];

  const feedbackText = busyKey ? "در حال ذخیره تغییرات…" : feedback?.text;
  const feedbackType = busyKey ? "info" : feedback?.type;

  return (
    <div className="min-w-0 space-y-5" data-testid="notification-settings-panel">
      <div
        className="min-h-[52px]"
        role={feedbackType === "error" ? "alert" : "status"}
        aria-live={feedbackType === "error" ? "assertive" : "polite"}
        aria-atomic="true"
      >
        {feedbackText ? (
          <div
            className={[
              "flex min-h-[52px] items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold leading-6",
              feedbackType === "success"
                ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                : feedbackType === "error"
                  ? "border-rose-100 bg-rose-50 text-rose-700"
                  : "border-violet-100 bg-violet-50 text-violet-700",
            ].join(" ")}
          >
            {busyKey ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" /> : null}
            <span>{feedbackText}</span>
          </div>
        ) : null}
      </div>

      <section
        className="rounded-[26px] border border-violet-100 bg-white p-4 shadow-[0_14px_42px_rgba(76,29,149,0.055)] sm:p-5"
        aria-labelledby="notification-delivery-methods-title"
      >
        <div className="mb-4">
          <p className="text-[11px] font-black text-violet-700">۱</p>
          <h2 id="notification-delivery-methods-title" className="mt-1 text-lg font-black text-slate-950">روش‌های دریافت</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">انتخاب کن رواج از چه راه‌هایی به تو خبر بدهد. پیامک اعلان در این نسخه غیرفعال است.</p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {channelCards.map((card) => {
            const Icon = card.icon;
            const checked = data.settings.channels[card.key];
            return (
              <article
                key={card.key}
                className={[
                  "rounded-[22px] border p-4 transition-all duration-200 motion-reduce:transition-none",
                  card.disabled
                    ? "border-slate-100 bg-slate-50/80"
                    : "border-violet-100 bg-white hover:border-violet-200 hover:shadow-[0_10px_28px_rgba(76,29,149,0.07)]",
                ].join(" ")}
              >
                <div className="flex min-h-11 items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-black text-slate-900">{card.title}</h3>
                    <p className="mt-1 break-words text-xs font-bold leading-6 text-slate-500" dir={card.key === "email" && data.capabilities.email ? "ltr" : undefined}>
                      {card.description}
                    </p>
                    {card.key === "email" && card.disabled && verifyEmailHref ? (
                      <Link
                        href={verifyEmailHref}
                        className="mt-2 inline-flex min-h-11 cursor-pointer items-center text-xs font-black text-violet-700 underline decoration-violet-200 underline-offset-4 transition-colors duration-200 hover:text-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
                      >
                        رفتن به تأیید ایمیل حساب
                      </Link>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={`دریافت اعلان از ${card.title}`}
                    disabled={card.disabled || Boolean(busyKey)}
                    onClick={() => void save(
                      { channels: { [card.key]: !checked } },
                      `channel:${card.key}`,
                      (current) => ({
                        ...current,
                        settings: {
                          ...current.settings,
                          channels: { ...current.settings.channels, [card.key]: !checked },
                        },
                      }),
                    )}
                    className={[
                      "relative grid h-11 w-[60px] shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-200 ease-out",
                      "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
                      "disabled:cursor-not-allowed disabled:opacity-45",
                      checked ? "bg-violet-700" : "bg-slate-200",
                    ].join(" ")}
                  >
                    <span className="relative block h-7 w-[52px]">
                      <span
                        className={[
                          "absolute top-0 block h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none",
                          checked ? "-translate-x-[25px]" : "translate-x-0",
                        ].join(" ")}
                      />
                    </span>
                  </button>
                </div>
              </article>
            );
          })}

          <article className="rounded-[22px] border border-slate-200 bg-slate-50 p-4" aria-disabled="true">
            <div className="flex min-h-11 items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                <MessageSquareOff className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900">پیامک</h3>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">ارسال پیامک برای اعلان‌های حساب فعلاً غیرفعال است و کنترلی برای فعال‌کردن آن وجود ندارد.</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      <div aria-labelledby="notification-devices-title">
        <div className="mb-3 px-1">
          <p className="text-[11px] font-black text-violet-700">۲</p>
          <h2 id="notification-devices-title" className="mt-1 text-lg font-black text-slate-950">دستگاه‌ها</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">دستگاه‌هایی را که اجازه دارند Push دریافت کنند فعال، آزمایش یا قطع کن.</p>
        </div>
        <PushDeviceManager scope={scope} />
      </div>

      <section
        className="rounded-[26px] border border-violet-100 bg-white p-4 shadow-[0_14px_42px_rgba(76,29,149,0.055)] sm:p-5"
        aria-labelledby="notification-topics-title"
      >
        <p className="text-[11px] font-black text-violet-700">۳</p>
        <h2 id="notification-topics-title" className="mt-1 text-lg font-black text-slate-950">موضوع‌ها و رویدادها</h2>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
          «پیش‌فرض رواج» در سطح موضوع از تنظیم استاندارد همان اعلان پیروی می‌کند؛ هر رویداد هم می‌تواند از موضوعش پیروی کند یا استثنا داشته باشد.
        </p>

        <div className="mt-4 grid gap-3">
          {categoryRows.map((category) => {
            const open = expanded === category.key;
            const contentId = `notification-category-${category.key}`;
            return (
              <div key={category.key} className="overflow-hidden rounded-[20px] border border-slate-200 bg-white">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={contentId}
                  onClick={() => setExpanded(open ? null : category.key)}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-right transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-violet-200 motion-reduce:transition-none"
                >
                  <span className="flex-1 text-sm font-black text-slate-900">{CATEGORY_LABELS[category.key]}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  id={contentId}
                  hidden={!open}
                  className="border-t border-slate-100 p-3 sm:p-4"
                >
                  <div className="mb-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                    <p className="text-xs font-black text-violet-950">تنظیم موضوع</p>
                    <p className="mt-1 text-[11px] font-bold leading-5 text-violet-700">این انتخاب مبنای همه رویدادهای این موضوع است.</p>
                    <div className="mt-3 grid gap-3 lg:grid-cols-3">
                      {(["in_app", "email", "push"] as const).map((channel) => {
                        const value = data.settings.categories[category.key]?.[channel] ?? "inherit";
                        return (
                          <div key={channel} className="min-w-0">
                            <p className="mb-1.5 text-[11px] font-black text-slate-700">{CHANNEL_LABELS[channel]}</p>
                            <OverrideSelector
                              value={value}
                              inheritLabel="پیش‌فرض رواج"
                              disabled={Boolean(busyKey)}
                              label={`${CATEGORY_LABELS[category.key]}، ${CHANNEL_LABELS[channel]}`}
                              onChange={(nextValue) => void save(
                                { categories: { [category.key]: { [channel]: nextValue } } },
                                `category:${category.key}:${channel}`,
                                (current) => ({
                                  ...current,
                                  settings: {
                                    ...current.settings,
                                    categories: {
                                      ...current.settings.categories,
                                      [category.key]: {
                                        ...(current.settings.categories[category.key] ?? {}),
                                        [channel]: nextValue,
                                      },
                                    },
                                  },
                                }),
                              )}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-3">
                    {category.events.map((event) => (
                      <article key={event.type} className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                        <p className="break-words text-xs font-black leading-6 text-slate-800">{event.label}</p>
                        <div className="mt-3 grid gap-3 lg:grid-cols-3">
                          {(["in_app", "email", "push"] as const).map((channel) => {
                            const value = data.settings.events[event.type]?.[channel] ?? "inherit";
                            return (
                              <div key={channel} className="min-w-0">
                                <p className="mb-1.5 text-[11px] font-black text-slate-600">{CHANNEL_LABELS[channel]}</p>
                                <OverrideSelector
                                  value={value}
                                  inheritLabel="پیروی از دسته"
                                  disabled={Boolean(busyKey)}
                                  label={`${event.label}، ${CHANNEL_LABELS[channel]}`}
                                  onChange={(nextValue) => void save(
                                    { events: { [event.type]: { [channel]: nextValue } } },
                                    `event:${event.type}:${channel}`,
                                    (current) => ({
                                      ...current,
                                      settings: {
                                        ...current.settings,
                                        events: {
                                          ...current.settings.events,
                                          [event.type]: {
                                            ...(current.settings.events[event.type] ?? {}),
                                            [channel]: nextValue,
                                          },
                                        },
                                      },
                                    }),
                                  )}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section
        className="rounded-[26px] border border-violet-100 bg-white p-4 shadow-[0_14px_42px_rgba(76,29,149,0.055)] sm:p-5"
        aria-labelledby="notification-privacy-title"
      >
        <p className="text-[11px] font-black text-violet-700">۴</p>
        <h2 id="notification-privacy-title" className="mt-1 text-lg font-black text-slate-950">زمان و حریم خصوصی</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-[22px] border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-black text-slate-900">سکوت زمانی</p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">ایمیل و Push تا پایان این بازه به تعویق می‌افتند؛ اعلان داخل رواج فوری می‌ماند.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={quietDraft.enabled}
                aria-label="فعال‌کردن سکوت زمانی اعلان‌ها"
                disabled={Boolean(busyKey)}
                onClick={() => persistQuietDraft({ ...quietDraft, enabled: !quietDraft.enabled }, "quiet:enabled")}
                className={[
                  "grid h-11 w-[60px] shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-200",
                  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
                  "disabled:cursor-not-allowed disabled:opacity-45",
                  quietDraft.enabled ? "bg-violet-700" : "bg-slate-200",
                ].join(" ")}
              >
                <span className="relative block h-7 w-[52px]">
                  <span className={`absolute top-0 block h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none ${quietDraft.enabled ? "-translate-x-[25px]" : "translate-x-0"}`} />
                </span>
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-black text-slate-600">
                شروع
                <input
                  type="time"
                  dir="ltr"
                  value={quietDraft.start}
                  disabled={Boolean(busyKey)}
                  aria-invalid={Boolean(quietErrors.start)}
                  aria-describedby={quietErrors.start ? "quiet-start-error" : undefined}
                  onChange={(event) => {
                    setQuietDraft((current) => ({ ...current, start: event.target.value }));
                    setQuietErrors((current) => ({ ...current, start: undefined }));
                  }}
                  onBlur={(event) => persistQuietDraft({ ...quietDraft, start: event.currentTarget.value }, "quiet:start")}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-base font-bold outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
                />
                {quietErrors.start ? <span id="quiet-start-error" className="mt-1 block text-[11px] font-bold leading-5 text-rose-600">{quietErrors.start}</span> : null}
              </label>
              <label className="text-xs font-black text-slate-600">
                پایان
                <input
                  type="time"
                  dir="ltr"
                  value={quietDraft.end}
                  disabled={Boolean(busyKey)}
                  aria-invalid={Boolean(quietErrors.end)}
                  aria-describedby={quietErrors.end ? "quiet-end-error" : undefined}
                  onChange={(event) => {
                    setQuietDraft((current) => ({ ...current, end: event.target.value }));
                    setQuietErrors((current) => ({ ...current, end: undefined }));
                  }}
                  onBlur={(event) => persistQuietDraft({ ...quietDraft, end: event.currentTarget.value }, "quiet:end")}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-base font-bold outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
                />
                {quietErrors.end ? <span id="quiet-end-error" className="mt-1 block text-[11px] font-bold leading-5 text-rose-600">{quietErrors.end}</span> : null}
              </label>
            </div>

            <label className="mt-3 block text-xs font-black text-slate-600">
              منطقه زمانی
              <input
                value={quietDraft.timezone}
                disabled={Boolean(busyKey)}
                aria-invalid={Boolean(quietErrors.timezone)}
                aria-describedby={quietErrors.timezone ? "quiet-timezone-error" : undefined}
                onChange={(event) => {
                  setQuietDraft((current) => ({ ...current, timezone: event.target.value }));
                  setQuietErrors((current) => ({ ...current, timezone: undefined }));
                }}
                onBlur={(event) => persistQuietDraft({ ...quietDraft, timezone: event.currentTarget.value.trim() }, "quiet:timezone")}
                placeholder="Asia/Tehran"
                dir="ltr"
                autoCapitalize="none"
                spellCheck={false}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-base font-bold outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
              />
              {quietErrors.timezone ? <span id="quiet-timezone-error" className="mt-1 block text-[11px] font-bold leading-5 text-rose-600">{quietErrors.timezone}</span> : null}
            </label>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {(["email", "push"] as const).map((channel) => {
                const active = quietDraft.channels[channel];
                return (
                  <button
                    key={channel}
                    type="button"
                    role="switch"
                    aria-checked={active}
                    aria-label={channel === "email" ? "تعویق ایمیل در سکوت زمانی" : "تعویق اعلان دستگاه در سکوت زمانی"}
                    disabled={Boolean(busyKey)}
                    onClick={() => persistQuietDraft({
                      ...quietDraft,
                      channels: { ...quietDraft.channels, [channel]: !active },
                    }, `quiet:${channel}`)}
                    className={[
                      "min-h-11 cursor-pointer rounded-xl border px-3 text-xs font-black transition-all duration-200",
                      "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
                      "disabled:cursor-not-allowed disabled:opacity-45",
                      active
                        ? "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100"
                        : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:text-violet-700",
                    ].join(" ")}
                  >
                    {channel === "email" ? "تعویق ایمیل" : "تعویق Push"} · {active ? "روشن" : "خاموش"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[22px] border border-slate-200 bg-slate-50/50 p-4">
            <label className="block">
              <span className="text-sm font-black text-slate-900">جزئیات روی صفحه قفل</span>
              <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">مشخص کن اعلان دستگاه چقدر از جزئیات محتوا را قبل از بازکردن رواج نشان دهد.</span>
              <select
                value={data.settings.pushDetailMode}
                disabled={Boolean(busyKey)}
                onChange={(event) => {
                  const value = event.target.value === "title" ? "title" : "private";
                  void save(
                    { pushDetailMode: value },
                    "push-detail",
                    (current) => ({
                      ...current,
                      settings: { ...current.settings, pushDetailMode: value },
                    }),
                  );
                }}
                className="mt-3 min-h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-base font-bold outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
              >
                <option value="private">خصوصی‌تر؛ بدون جزئیات محتوا</option>
                <option value="title">نمایش عنوان مجاز محتوا</option>
              </select>
            </label>
            <p className="mt-4 rounded-2xl border border-violet-100 bg-white p-3 text-xs font-bold leading-6 text-violet-800">
              خاموش‌کردن یک رویداد یا کانال فقط ارسال‌های آینده را متوقف می‌کند؛ سابقه اعلان‌ها و تصمیم‌های قبلی حذف نمی‌شود.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
