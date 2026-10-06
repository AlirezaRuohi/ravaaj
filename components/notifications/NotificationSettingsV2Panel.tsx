"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock3,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageSquare,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { PushDeviceManager } from "@/components/notifications/PushDeviceManager";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import {
  contentReviewGroup,
  effectiveNotificationSetting,
  normalizeNotificationSettingsTab,
  NOTIFICATION_SETTINGS_TABS,
  quietHoursSummary,
  type ContentReviewGroup,
  type EditableNotificationChannel,
  type NotificationOverride,
  type NotificationSettingsTab,
} from "@/lib/notifications/notification-settings-ui";

type Channel = EditableNotificationChannel | "sms";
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
  categories: Record<string, Partial<Record<Channel, NotificationOverride>>>;
  events: Record<string, Partial<Record<Channel, NotificationOverride>>>;
  quietHours: QuietHours;
  pushDetailMode: "private" | "title";
};
type CatalogEvent = {
  type: string;
  label: string;
  defaultChannels: Record<EditableNotificationChannel, boolean>;
};
type Category = { key: string; events: CatalogEvent[] };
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

const CHANNEL_LABELS: Record<EditableNotificationChannel, string> = {
  in_app: "داخل رواج",
  email: "ایمیل",
  push: "اعلان دستگاه",
};

const CATEGORY_META: Record<string, {
  label: string;
  description: string;
  icon: LucideIcon;
}> = {
  content_review: {
    label: "بررسی و انتشار محتوا",
    description: "نتیجه بررسی و انتشار محصول، نیاز و همراهی‌های تو.",
    icon: CheckCircle2,
  },
  payments_rewards: {
    label: "پرداخت و پاداش",
    description: "وضعیت پرداخت، بازپرداخت و آماده‌شدن یا ارسال پاداش.",
    icon: Sparkles,
  },
  support: {
    label: "پشتیبانی",
    description: "پاسخ‌ها و تغییرات مرتبط با درخواست‌های پشتیبانی.",
    icon: MessageSquare,
  },
  subscription_access: {
    label: "اشتراک و دسترسی",
    description: "تغییرات پلاس و دسترسی‌های مرتبط با هویت و حساب.",
    icon: ShieldCheck,
  },
  account_security: {
    label: "امنیت حساب",
    description: "تغییرات مهم امنیتی و دسترسی به حساب.",
    icon: LockKeyhole,
  },
  activity_digest: {
    label: "جمع‌بندی فعالیت",
    description: "جمع‌بندی‌های اختیاری و دوره‌ای از فعالیت‌های رواج.",
    icon: Bell,
  },
  admin_operations: {
    label: "عملیات مدیریتی",
    description: "رویدادهای عملیاتی مورد نیاز حساب مدیریتی.",
    icon: ShieldCheck,
  },
};

const CONTENT_FILTERS: Array<{ id: ContentReviewGroup; label: string }> = [
  { id: "all", label: "همه" },
  { id: "product", label: "محصول" },
  { id: "need", label: "نیاز" },
  { id: "campaign", label: "کمپین" },
];

function cloneQuietHours(value: QuietHours): QuietHours {
  return { ...value, channels: { ...value.channels } };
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

function SettingSelect({
  value,
  inheritLabel,
  disabled,
  label,
  effectiveText,
  onChange,
}: {
  value: NotificationOverride;
  inheritLabel: string;
  disabled: boolean;
  label: string;
  effectiveText?: string;
  onChange: (value: NotificationOverride) => void;
}) {
  return (
    <div className="min-w-0">
      <select
        value={value}
        aria-label={label}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as NotificationOverride)}
        className="min-h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none transition-[border-color,box-shadow,background-color] duration-200 hover:border-violet-300 focus-visible:border-violet-400 focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 motion-reduce:transition-none"
      >
        <option value="inherit">{inheritLabel}</option>
        <option value="on">روشن</option>
        <option value="off">خاموش</option>
      </select>
      {effectiveText ? (
        <p className="mt-1 text-[11px] font-medium leading-5 text-slate-500">{effectiveText}</p>
      ) : null}
    </div>
  );
}

function Toggle({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={[
        "relative grid h-11 w-[58px] shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none",
        checked ? "bg-violet-700" : "bg-slate-200",
      ].join(" ")}
    >
      <span className="relative block h-7 w-[50px]">
        <span
          className={[
            "absolute top-0 block h-7 w-7 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none",
            checked ? "-translate-x-[23px]" : "translate-x-0",
          ].join(" ")}
        />
      </span>
    </button>
  );
}

function StatusBadge({ tone, children }: { tone: "on" | "off" | "info"; children: ReactNode }) {
  const className = tone === "on"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : tone === "off"
      ? "border-slate-200 bg-slate-50 text-slate-600"
      : "border-violet-200 bg-violet-50 text-violet-700";
  return (
    <span className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-[11px] font-bold ${className}`}>
      {children}
    </span>
  );
}

function eventOverrideCount(settings: Settings, category: Category) {
  let count = 0;
  for (const channel of ["in_app", "email", "push"] as const) {
    if ((settings.categories[category.key]?.[channel] ?? "inherit") !== "inherit") count += 1;
  }
  for (const event of category.events) {
    for (const channel of ["in_app", "email", "push"] as const) {
      if ((settings.events[event.type]?.[channel] ?? "inherit") !== "inherit") count += 1;
    }
  }
  return count;
}

function effectiveText(input: {
  settings: Settings;
  categoryKey: string;
  event: CatalogEvent;
  channel: EditableNotificationChannel;
}) {
  const result = effectiveNotificationSetting({
    globalEnabled: input.settings.channels[input.channel],
    eventOverride: input.settings.events[input.event.type]?.[input.channel] ?? "inherit",
    categoryOverride: input.settings.categories[input.categoryKey]?.[input.channel] ?? "inherit",
    catalogDefault: input.event.defaultChannels[input.channel],
  });
  if (result.source === "channel") return "موثر: خاموش؛ روش دریافت عمومی خاموش است.";
  const source = result.source === "event"
    ? "تنظیم این رویداد"
    : result.source === "category"
      ? "تنظیم موضوع"
      : "پیش‌فرض رواج";
  return `موثر: ${result.enabled ? "روشن" : "خاموش"} · ${source}`;
}

export function NotificationSettingsV2Panel({ scope = "user" }: { scope?: "user" | "admin" }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();
  const endpoint = scope === "admin" ? "/api/admin/notification-settings" : "/api/me/notification-settings";

  const [activeTab, setActiveTab] = useState<NotificationSettingsTab>(() => normalizeNotificationSettingsTab(searchParams.get("notificationTab")));
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [detailsCategory, setDetailsCategory] = useState<string | null>(null);
  const [eventSearch, setEventSearch] = useState("");
  const [contentFilter, setContentFilter] = useState<ContentReviewGroup>("all");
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
  const tabRefs = useRef<Partial<Record<NotificationSettingsTab, HTMLButtonElement | null>>>({});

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

  useEffect(() => scheduleEffectTask(() => {
    const raw = searchParams.get("notificationTab");
    const normalized = normalizeNotificationSettingsTab(raw);
    setActiveTab(normalized);
    if (raw && raw !== normalized) {
      const params = new URLSearchParams(searchKey);
      params.delete("notificationTab");
      const query = params.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
    }
  }), [pathname, router, searchKey, searchParams]);

  useEffect(() => {
    if (feedback?.type !== "success") return;
    const timer = window.setTimeout(() => setFeedback((current) => current?.type === "success" ? null : current), 2600);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  function activateTab(tab: NotificationSettingsTab, focus = false) {
    setActiveTab(tab);
    const params = new URLSearchParams(searchKey);
    params.set("notificationTab", tab);
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
    if (focus) {
      window.requestAnimationFrame(() => {
        const node = tabRefs.current[tab];
        node?.focus();
        node?.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      });
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, tab: NotificationSettingsTab) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = NOTIFICATION_SETTINGS_TABS.findIndex((item) => item.id === tab);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? NOTIFICATION_SETTINGS_TABS.length - 1
        : event.key === "ArrowLeft"
          ? (index + 1) % NOTIFICATION_SETTINGS_TABS.length
          : (index - 1 + NOTIFICATION_SETTINGS_TABS.length) % NOTIFICATION_SETTINGS_TABS.length;
    activateTab(NOTIFICATION_SETTINGS_TABS[nextIndex]?.id ?? "channels", true);
  }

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
      setFeedback({ type: "success", text: result.message || "ذخیره شد." });
      return true;
    } catch {
      applyAuthoritative(previous);
      needsResync = true;
      setFeedback({
        type: "error",
        text: "اتصال با سرور برقرار نشد؛ وضعیت قبلی برگردانده شد.",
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
    () => (data?.catalog ?? []).filter((category) => CATEGORY_META[category.key]),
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
      <div className="mx-auto w-full max-w-[1040px] rounded-[20px] border border-slate-200 bg-white p-4 sm:p-6" aria-busy="true" aria-label="در حال بارگذاری تنظیمات اعلان">
        <div className="h-12 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
        <div className="mt-5 space-y-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-slate-50 motion-reduce:animate-none" />)}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-[1040px] rounded-[20px] border border-rose-200 bg-white p-5">
        <div role="alert" className="text-sm font-semibold leading-7 text-rose-700">
          {feedback?.text || "تنظیمات اعلان در دسترس نیست."}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-sm font-bold text-white transition-colors duration-200 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  const statusText = busyKey ? "درحال ذخیره…" : feedback?.type === "success" ? "ذخیره شد" : feedback?.text;
  const statusTone = busyKey ? "info" : feedback?.type;

  const tabPanelClass = "notification-settings-panel-in outline-none";

  return (
    <div className="mx-auto w-full max-w-[1040px] min-w-0" data-testid="notification-settings-panel">
      <div className="rounded-[20px] border border-slate-200 bg-white shadow-[0_12px_34px_rgba(15,23,42,0.045)]">
        <div className="border-b border-slate-100 px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="flex min-h-8 flex-wrap items-center justify-between gap-2 pb-3">
            <p className="text-xs font-medium text-slate-500">تنظیمات هر تب مستقل است و فقط تغییرات واقعی ذخیره می‌شوند.</p>
            <div
              role={statusTone === "error" ? "alert" : "status"}
              aria-live={statusTone === "error" ? "assertive" : "polite"}
              aria-atomic="true"
              className="flex min-h-7 items-center gap-2 text-xs font-semibold"
            >
              {statusText ? (
                <>
                  {busyKey ? <LoaderCircle className="h-4 w-4 animate-spin text-violet-600 motion-reduce:animate-none" /> : null}
                  <span className={statusTone === "error" ? "text-rose-700" : statusTone === "success" ? "text-emerald-700" : "text-violet-700"}>
                    {statusText}
                  </span>
                  {statusTone === "error" ? (
                    <button
                      type="button"
                      onClick={() => void load()}
                      className="min-h-7 cursor-pointer rounded-lg px-2 text-violet-700 underline decoration-violet-200 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200"
                    >
                      همگام‌سازی
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>

          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-5 bg-gradient-to-l from-white to-transparent sm:hidden" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-5 bg-gradient-to-r from-white to-transparent sm:hidden" />
            <div
              role="tablist"
              aria-label="بخش‌های تنظیمات اعلان"
              className="notification-tabs-scrollbar flex gap-1 overflow-x-auto overscroll-x-contain pb-1 pt-1 sm:gap-2"
            >
              {NOTIFICATION_SETTINGS_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`notification-settings-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`notification-settings-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    ref={(node) => { tabRefs.current[tab.id] = node; }}
                    onClick={() => activateTab(tab.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
                    className={[
                      "min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-4 text-sm font-bold transition-colors duration-200",
                      "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none sm:flex-1",
                      selected
                        ? "bg-violet-700 text-white"
                        : "bg-transparent text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                    ].join(" ")}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="notification-settings-surface p-4 sm:p-6">
          {activeTab === "channels" ? (
            <section
              id="notification-settings-panel-channels"
              role="tabpanel"
              aria-labelledby="notification-settings-tab-channels"
              tabIndex={0}
              className={tabPanelClass}
              data-testid="notification-tab-channels"
            >
              <div className="mb-4">
                <h2 className="text-lg font-bold text-slate-950">روش‌های دریافت</h2>
                <p className="mt-1 text-sm font-normal leading-7 text-slate-500">مشخص کن اعلان‌های مجاز از چه مسیرهایی به تو برسند.</p>
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {([
                  {
                    key: "in_app" as const,
                    icon: Bell,
                    title: "داخل رواج",
                    description: "وقتی روشن باشد، رویدادهای مجاز در مرکز اعلان رواج ثبت می‌شوند.",
                    disabled: false,
                  },
                  {
                    key: "email" as const,
                    icon: Mail,
                    title: "ایمیل",
                    description: data.capabilities.verifiedEmail
                      ? "اعلان‌های ایمیلی مجاز به ایمیل تأییدشده حساب ارسال می‌شوند."
                      : "این روش تا تأیید ایمیل حساب غیرفعال است.",
                    disabled: !data.capabilities.verifiedEmail,
                  },
                  {
                    key: "push" as const,
                    icon: Smartphone,
                    title: "اعلان روی دستگاه",
                    description: "این تنظیم اجازه استفاده از Push را می‌دهد؛ ثبت دستگاه و اجازه مرورگر جداگانه مدیریت می‌شوند.",
                    disabled: false,
                  },
                ]).map((row) => {
                  const Icon = row.icon;
                  const checked = data.settings.channels[row.key];
                  return (
                    <div key={row.key} className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{row.title}</h3>
                          <StatusBadge tone={checked ? "on" : "off"}>{checked ? "روشن" : "خاموش"}</StatusBadge>
                          {row.key === "push" ? (
                            <StatusBadge tone="info">{data.capabilities.activePushDevices.toLocaleString("fa-IR")} دستگاه فعال</StatusBadge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm font-normal leading-7 text-slate-500">{row.description}</p>
                        {row.key === "email" && data.capabilities.email ? (
                          <p dir="ltr" className="mt-1 break-all text-left text-sm font-medium text-slate-700">{data.capabilities.email}</p>
                        ) : null}
                        {row.key === "email" && row.disabled && verifyEmailHref ? (
                          <Link
                            href={verifyEmailHref}
                            className="mt-1 inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                          >
                            رفتن به تأیید ایمیل حساب
                          </Link>
                        ) : null}
                        {row.key === "push" ? (
                          <button
                            type="button"
                            onClick={() => activateTab("devices")}
                            className="mt-1 min-h-11 cursor-pointer rounded-lg px-1 text-sm font-semibold text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                          >
                            مدیریت دستگاه‌ها
                          </button>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 justify-end sm:justify-center">
                        <Toggle
                          checked={checked}
                          disabled={row.disabled || Boolean(busyKey)}
                          label={`دریافت اعلان از ${row.title}`}
                          onChange={() => void save(
                            { channels: { [row.key]: !checked } },
                            `channel:${row.key}`,
                            (current) => ({
                              ...current,
                              settings: {
                                ...current.settings,
                                channels: { ...current.settings.channels, [row.key]: !checked },
                              },
                            }),
                          )}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-medium leading-6 text-slate-500">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>پیامک فعلاً در دسترس نیست.</span>
              </div>
            </section>
          ) : null}

          {activeTab === "devices" ? (
            <section
              id="notification-settings-panel-devices"
              role="tabpanel"
              aria-labelledby="notification-settings-tab-devices"
              tabIndex={0}
              className={tabPanelClass}
              data-testid="notification-tab-devices"
            >
              <div className="mb-4">
                <h2 className="text-lg font-bold text-slate-950">دستگاه‌ها</h2>
                <p className="mt-1 text-sm font-normal leading-7 text-slate-500">اعلان مرورگر را برای این دستگاه فعال کن و اتصال‌های فعال حساب را مدیریت کن.</p>
              </div>
              <PushDeviceManager scope={scope} />
            </section>
          ) : null}

          {activeTab === "topics" ? (
            <section
              id="notification-settings-panel-topics"
              role="tabpanel"
              aria-labelledby="notification-settings-tab-topics"
              tabIndex={0}
              className={tabPanelClass}
              data-testid="notification-tab-topics"
            >
              <div className="mb-4">
                <h2 className="text-lg font-bold text-slate-950">موضوع‌ها</h2>
                <p className="mt-1 text-sm font-normal leading-7 text-slate-500">ابتدا تنظیم کلی هر موضوع را انتخاب کن؛ جزئیات رویدادها فقط در صورت نیاز باز می‌شوند.</p>
              </div>

              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
                {categoryRows.map((category) => {
                  const meta = CATEGORY_META[category.key];
                  const Icon = meta.icon;
                  const open = expandedCategory === category.key;
                  const detailsOpen = detailsCategory === category.key;
                  const customCount = eventOverrideCount(data.settings, category);
                  const query = eventSearch.trim().toLocaleLowerCase("fa");
                  const counts = {
                    product: category.events.filter((event) => contentReviewGroup(event.type) === "product").length,
                    need: category.events.filter((event) => contentReviewGroup(event.type) === "need").length,
                    campaign: category.events.filter((event) => contentReviewGroup(event.type) === "campaign").length,
                  };
                  const visibleEvents = category.events.filter((event) => {
                    const groupMatch = category.key !== "content_review"
                      || contentFilter === "all"
                      || contentReviewGroup(event.type) === contentFilter;
                    const searchMatch = !query
                      || event.label.toLocaleLowerCase("fa").includes(query)
                      || event.type.toLowerCase().includes(query);
                    return groupMatch && searchMatch;
                  });
                  const bodyId = `notification-topic-${category.key}`;
                  const detailsId = `notification-topic-details-${category.key}`;

                  return (
                    <div key={category.key} className="bg-white">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={bodyId}
                        onClick={() => {
                          setExpandedCategory(open ? null : category.key);
                          setDetailsCategory(null);
                          setEventSearch("");
                          setContentFilter("all");
                        }}
                        className="flex min-h-[76px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-right transition-colors duration-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-violet-200 motion-reduce:transition-none sm:px-5"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-slate-900 sm:text-base">{meta.label}</span>
                          <span className="mt-0.5 block text-sm font-normal leading-6 text-slate-500">{meta.description}</span>
                          <span className="mt-1 flex flex-wrap gap-2 text-[11px] font-semibold">
                            <span className="text-slate-500">{category.events.length.toLocaleString("fa-IR")} رویداد</span>
                            <span className={customCount > 0 ? "text-violet-700" : "text-slate-400"}>
                              {customCount > 0 ? `شخصی‌سازی‌شده · ${customCount.toLocaleString("fa-IR")} تغییر` : "پیش‌فرض رواج"}
                            </span>
                          </span>
                        </span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                      </button>

                      {open ? (
                        <div id={bodyId} className="notification-settings-panel-in border-t border-slate-100 px-4 py-4 sm:px-5">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">تنظیم کلی این موضوع</h3>
                            <p className="mt-1 text-sm font-normal leading-6 text-slate-500">رویدادهایی که استثنا ندارند از این انتخاب پیروی می‌کنند.</p>
                            <div className="notification-topic-channel-grid mt-3">
                              {(["in_app", "email", "push"] as const).map((channel) => {
                                const value = data.settings.categories[category.key]?.[channel] ?? "inherit";
                                return (
                                  <div key={channel} className="min-w-0">
                                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">{CHANNEL_LABELS[channel]}</span>
                                    <SettingSelect
                                      value={value}
                                      inheritLabel="پیش‌فرض رواج"
                                      disabled={Boolean(busyKey)}
                                      label={`${meta.label}، ${CHANNEL_LABELS[channel]}`}
                                      effectiveText={!data.settings.channels[channel] ? "روش دریافت عمومی این کانال خاموش است." : undefined}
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

                          <div className="mt-4 border-t border-slate-100 pt-4">
                            <button
                              type="button"
                              aria-expanded={detailsOpen}
                              aria-controls={detailsId}
                              onClick={() => setDetailsCategory(detailsOpen ? null : category.key)}
                              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-right text-sm font-bold text-violet-700 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
                            >
                              <span>تنظیم جزئیات رویدادها ({category.events.length.toLocaleString("fa-IR")})</span>
                              <ChevronDown className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                            </button>

                            {detailsOpen ? (
                              <div id={detailsId} className="notification-settings-panel-in mt-3">
                                <div className="flex flex-col gap-3">
                                  <div className="relative">
                                    <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                                    <input
                                      value={eventSearch}
                                      onChange={(event) => setEventSearch(event.target.value)}
                                      placeholder="جست‌وجوی رویداد"
                                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pr-10 pl-10 text-base font-normal text-slate-800 outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 motion-reduce:transition-none"
                                    />
                                    {eventSearch ? (
                                      <button
                                        type="button"
                                        aria-label="پاک‌کردن جست‌وجو"
                                        onClick={() => setEventSearch("")}
                                        className="absolute left-1 top-1 grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200"
                                      >
                                        <X className="h-4 w-4" />
                                      </button>
                                    ) : null}
                                  </div>

                                  {category.key === "content_review" ? (
                                    <div className="notification-tabs-scrollbar flex gap-2 overflow-x-auto pb-1">
                                      {CONTENT_FILTERS.map((filter) => {
                                        const count = filter.id === "all" ? category.events.length : counts[filter.id];
                                        const selected = contentFilter === filter.id;
                                        return (
                                          <button
                                            key={filter.id}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => setContentFilter(filter.id)}
                                            className={[
                                              "min-h-11 shrink-0 cursor-pointer rounded-xl border px-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
                                              selected
                                                ? "border-violet-700 bg-violet-700 text-white"
                                                : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
                                            ].join(" ")}
                                          >
                                            {filter.label} · {count.toLocaleString("fa-IR")}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  ) : null}
                                </div>

                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                                  <span>نمایش {visibleEvents.length.toLocaleString("fa-IR")} از {category.events.length.toLocaleString("fa-IR")} رویداد</span>
                                  {(eventSearch || (category.key === "content_review" && contentFilter !== "all")) ? (
                                    <button
                                      type="button"
                                      onClick={() => { setEventSearch(""); setContentFilter("all"); }}
                                      className="min-h-9 cursor-pointer rounded-lg px-2 font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200"
                                    >
                                      پاک‌کردن فیلترها
                                    </button>
                                  ) : null}
                                </div>

                                {visibleEvents.length === 0 ? (
                                  <div className="mt-3 rounded-xl bg-slate-50 px-4 py-6 text-center">
                                    <p className="text-sm font-semibold text-slate-600">رویدادی با این جست‌وجو و فیلتر پیدا نشد.</p>
                                    <button
                                      type="button"
                                      onClick={() => { setEventSearch(""); setContentFilter("all"); }}
                                      className="mt-2 min-h-11 cursor-pointer rounded-xl px-3 text-sm font-bold text-violet-700 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                                    >
                                      پاک‌کردن جست‌وجو و فیلتر
                                    </button>
                                  </div>
                                ) : (
                                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                                    <div className="notification-event-grid-header gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
                                      <span>رویداد</span>
                                      <span>{CHANNEL_LABELS.in_app}</span>
                                      <span>{CHANNEL_LABELS.email}</span>
                                      <span>{CHANNEL_LABELS.push}</span>
                                    </div>
                                    <div className="divide-y divide-slate-100">
                                      {visibleEvents.map((event) => (
                                        <div key={event.type} data-testid="notification-event-row" className="notification-event-grid-row min-w-0 px-3 py-3">
                                          <div className="min-w-0 self-center">
                                            <p className="break-words text-sm font-semibold leading-6 text-slate-800">{event.label}</p>
                                          </div>
                                          {(["in_app", "email", "push"] as const).map((channel) => {
                                            const value = data.settings.events[event.type]?.[channel] ?? "inherit";
                                            return (
                                              <div key={channel} className="min-w-0">
                                                <span className="notification-event-mobile-label mb-1 block text-xs font-semibold text-slate-500">{CHANNEL_LABELS[channel]}</span>
                                                <SettingSelect
                                                  value={value}
                                                  inheritLabel="پیروی از موضوع"
                                                  disabled={Boolean(busyKey)}
                                                  label={`${event.label}، ${CHANNEL_LABELS[channel]}`}
                                                  effectiveText={effectiveText({ settings: data.settings, categoryKey: category.key, event, channel })}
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
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {activeTab === "privacy" ? (
            <section
              id="notification-settings-panel-privacy"
              role="tabpanel"
              aria-labelledby="notification-settings-tab-privacy"
              tabIndex={0}
              className={tabPanelClass}
              data-testid="notification-tab-privacy"
            >
              <div className="mb-4">
                <h2 className="text-lg font-bold text-slate-950">زمان و حریم خصوصی</h2>
                <p className="mt-1 text-sm font-normal leading-7 text-slate-500">زمان ارسال ایمیل و Push و میزان جزئیات قابل نمایش روی دستگاه را کنترل کن.</p>
              </div>

              <div className="notification-privacy-grid">
                <div className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Clock3 className="h-5 w-5 text-violet-700" aria-hidden="true" />
                        <h3 className="text-base font-bold text-slate-900">ساعت‌های سکوت</h3>
                      </div>
                      <p className="mt-2 text-sm font-normal leading-7 text-slate-500">در این بازه ایمیل و Push انتخاب‌شده تا پایان سکوت به تعویق می‌افتند.</p>
                    </div>
                    <Toggle
                      checked={quietDraft.enabled}
                      disabled={Boolean(busyKey)}
                      label="فعال‌کردن ساعت‌های سکوت"
                      onChange={() => persistQuietDraft({ ...quietDraft, enabled: !quietDraft.enabled }, "quiet:enabled")}
                    />
                  </div>

                  <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5">
                    <p className="text-xs font-semibold text-slate-500">{quietDraft.enabled ? "برنامه فعال" : "برنامه ذخیره‌شده · فعلاً خاموش"}</p>
                    <p className="mt-1 text-sm font-bold leading-6 text-slate-800" dir="rtl">
                      {quietHoursSummary(quietDraft)}
                    </p>
                  </div>

                  {quietDraft.enabled ? (
                    <div className="notification-settings-panel-in mt-4 border-t border-slate-100 pt-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm font-semibold text-slate-600">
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
                            className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-base font-medium outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
                          />
                          {quietErrors.start ? <span id="quiet-start-error" className="mt-1 block text-xs font-medium leading-5 text-rose-600">{quietErrors.start}</span> : null}
                        </label>
                        <label className="text-sm font-semibold text-slate-600">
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
                            className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-base font-medium outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
                          />
                          {quietErrors.end ? <span id="quiet-end-error" className="mt-1 block text-xs font-medium leading-5 text-rose-600">{quietErrors.end}</span> : null}
                        </label>
                      </div>

                      <label className="mt-3 block text-sm font-semibold text-slate-600">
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
                          className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-left text-base font-medium outline-none transition-colors duration-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 motion-reduce:transition-none"
                        />
                        {quietErrors.timezone ? <span id="quiet-timezone-error" className="mt-1 block text-xs font-medium leading-5 text-rose-600">{quietErrors.timezone}</span> : null}
                      </label>

                      <fieldset className="mt-4">
                        <legend className="text-sm font-semibold text-slate-700">کانال‌های تحت تأثیر</legend>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {(["email", "push"] as const).map((channel) => {
                            const checked = quietDraft.channels[channel];
                            return (
                              <label key={channel} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 transition-colors duration-200 hover:border-violet-200 hover:bg-violet-50 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-violet-100 motion-reduce:transition-none">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={Boolean(busyKey)}
                                  onChange={() => persistQuietDraft({
                                    ...quietDraft,
                                    channels: { ...quietDraft.channels, [channel]: !checked },
                                  }, `quiet:${channel}`)}
                                  className="h-5 w-5 cursor-pointer accent-violet-700 disabled:cursor-not-allowed"
                                />
                                <span className="text-sm font-semibold text-slate-700">{channel === "email" ? "ایمیل" : "اعلان دستگاه"}</span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    </div>
                  ) : null}
                </div>

                <fieldset className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                  <legend className="px-1 text-base font-bold text-slate-900">محتوای اعلان روی دستگاه</legend>
                  <p className="mt-1 text-sm font-normal leading-7 text-slate-500">این تنظیم فقط میزان محتوایی را که رواج در Push می‌فرستد تعیین می‌کند؛ نمایش صفحه قفل در اختیار سیستم‌عامل است.</p>

                  <div className="mt-4 grid gap-3">
                    {([
                      {
                        value: "private" as const,
                        title: "محتوای خصوصی",
                        description: "جزئیات حساس در متن Push نمایش داده نمی‌شود.",
                        previewTitle: "رواج",
                        previewBody: "یک اعلان جدید داری.",
                      },
                      {
                        value: "title" as const,
                        title: "نمایش عنوانِ مجاز",
                        description: "فقط برای رویدادهایی که عنوان در آن‌ها مجاز است، عنوان نمایش داده می‌شود.",
                        previewTitle: "رواج",
                        previewBody: "نمونه: انتشار محصول تأیید شد.",
                      },
                    ]).map((option) => {
                      const checked = data.settings.pushDetailMode === option.value;
                      return (
                        <label
                          key={option.value}
                          className={[
                            "cursor-pointer rounded-xl border p-3 transition-colors duration-200 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-violet-100 motion-reduce:transition-none",
                            checked ? "border-violet-300 bg-violet-50/60" : "border-slate-200 bg-white hover:border-violet-200",
                          ].join(" ")}
                        >
                          <span className="flex min-h-11 items-start gap-3">
                            <input
                              type="radio"
                              name={`push-detail-${scope}`}
                              value={option.value}
                              checked={checked}
                              disabled={Boolean(busyKey)}
                              onChange={() => void save(
                                { pushDetailMode: option.value },
                                "push-detail",
                                (current) => ({
                                  ...current,
                                  settings: { ...current.settings, pushDetailMode: option.value },
                                }),
                              )}
                              className="mt-1 h-5 w-5 cursor-pointer accent-violet-700 disabled:cursor-not-allowed"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-bold text-slate-900">{option.title}</span>
                              <span className="mt-1 block text-sm font-normal leading-6 text-slate-500">{option.description}</span>
                            </span>
                          </span>
                          <span className="mt-3 block rounded-xl bg-slate-50 px-3 py-2.5" aria-label="نمونه نمایشی اعلان">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">نمونه نمایشی</span>
                            <span className="mt-1 block text-sm font-bold text-slate-800">{option.previewTitle}</span>
                            <span className="mt-0.5 block text-sm font-normal text-slate-500">{option.previewBody}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
