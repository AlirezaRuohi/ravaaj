"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Bell,
  ChevronDown,
  Clock,
  CreditCard,
  Headphones,
  Info,
  Layers3,
  LoaderCircle,
  Lock,
  Mail,
  Search,
  Settings,
  Shield,
  Smartphone,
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
  type MouseEvent,
  type ReactNode,
} from "react";
import { PushDeviceManager } from "@/components/notifications/PushDeviceManager";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import {
  contentEventGroup,
  effectiveNotificationSelection,
  explicitOverrideCount,
  normalizeNotificationSettingsTabParams,
  quietHoursSummary,
  type NotificationEditableChannel,
  type NotificationSettingsTab,
} from "@/lib/notifications/settings-ui";

type Channel = "in_app" | "email" | "push" | "sms";
type EditableChannel = NotificationEditableChannel;
type Override = "on" | "off" | "inherit";
type QuietHours = {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
  channels: { email: boolean; push: boolean };
};
type SettingsState = {
  version: 2;
  channels: Record<Channel, boolean>;
  categories: Record<string, Partial<Record<Channel, Override>>>;
  events: Record<string, Partial<Record<Channel, Override>>>;
  quietHours: QuietHours;
  pushDetailMode: "private" | "title";
};
type CatalogEvent = {
  type: string;
  label: string;
  defaultChannels: Record<EditableChannel, boolean>;
};
type Category = { key: string; events: CatalogEvent[] };
type Payload = {
  settings: SettingsState;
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
type Feedback = { type: "success" | "error" | "info"; text: string };
type ContentFilter = "all" | "product" | "need" | "campaign";

const TAB_META: Array<{
  id: NotificationSettingsTab;
  label: string;
  icon: LucideIcon;
}> = [
  { id: "channels", label: "روش‌های دریافت", icon: Bell },
  { id: "devices", label: "دستگاه‌ها", icon: Smartphone },
  { id: "topics", label: "موضوع‌ها", icon: Layers3 },
  { id: "privacy", label: "زمان و حریم خصوصی", icon: Shield },
];

const CATEGORY_META: Record<string, { label: string; description: string; icon: LucideIcon }> = {
  admin_operations: {
    label: "عملیات مدیریتی",
    description: "رویدادهای مهمی که برای پیگیری مدیریت رواج لازم‌اند.",
    icon: Settings,
  },
  content_review: {
    label: "بررسی و انتشار محتوا",
    description: "نتیجه بررسی، اصلاح، رد یا انتشار محصول، نیاز و همراهی.",
    icon: Layers3,
  },
  payments_rewards: {
    label: "پرداخت و پاداش",
    description: "وضعیت پرداخت، بازپرداخت و مراحل پاداش.",
    icon: CreditCard,
  },
  support: {
    label: "پشتیبانی",
    description: "پاسخ‌ها و پیگیری‌های مربوط به درخواست‌های پشتیبانی.",
    icon: Headphones,
  },
  subscription_access: {
    label: "اشتراک و دسترسی",
    description: "شروع، پایان و تغییرهای دسترسی یا اشتراک رواج.",
    icon: Activity,
  },
  account_security: {
    label: "امنیت حساب",
    description: "تغییرهای امنیتی مهم حساب و هویت.",
    icon: Lock,
  },
  activity_digest: {
    label: "جمع‌بندی فعالیت‌ها",
    description: "خلاصه‌های اختیاری از فعالیت‌های حساب.",
    icon: Bell,
  },
};

const CHANNEL_LABELS: Record<EditableChannel, string> = {
  in_app: "داخل رواج",
  email: "ایمیل",
  push: "اعلان دستگاه",
};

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

function toFaNumber(value: number) {
  return value.toLocaleString("fa-IR");
}

function customizationCount(category: Category, settings: SettingsState) {
  let count = explicitOverrideCount(settings.categories[category.key] as Partial<Record<EditableChannel, Override>> | undefined);
  for (const event of category.events) {
    count += explicitOverrideCount(settings.events[event.type] as Partial<Record<EditableChannel, Override>> | undefined);
  }
  return count;
}

function sourceLabel(source: "channel" | "event" | "category" | "default") {
  if (source === "channel") return "کانال عمومی";
  if (source === "event") return "همین رویداد";
  if (source === "category") return "موضوع";
  return "پیش‌فرض رواج";
}

function OverrideSelect({
  value,
  disabled,
  label,
  inheritLabel,
  onChange,
}: {
  value: Override;
  disabled: boolean;
  label: string;
  inheritLabel: string;
  onChange: (value: Override) => void;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      aria-label={label}
      onChange={(event) => onChange(event.target.value as Override)}
      className="min-h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none transition-colors duration-200 hover:border-violet-300 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 motion-reduce:transition-none"
    >
      <option value="inherit">{inheritLabel}</option>
      <option value="on">روشن</option>
      <option value="off">خاموش</option>
    </select>
  );
}

function GlobalSwitch({
  checked,
  disabled,
  label,
  onClick,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      dir="ltr"
      className={[
        "group relative grid h-11 w-[52px] shrink-0 cursor-pointer place-items-center rounded-xl",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200",
        "disabled:cursor-not-allowed disabled:opacity-45",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className={[
          "relative block h-6 w-11 rounded-full border transition-all duration-200 ease-out",
          "motion-reduce:transition-none",
          checked
            ? "border-violet-600 bg-violet-600 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] group-hover:bg-violet-700"
            : "border-slate-300 bg-slate-200 group-hover:border-slate-400 group-hover:bg-slate-300",
        ].join(" ")}
      >
        <span
          className={[
            "absolute left-0.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white",
            "shadow-[0_1px_3px_rgba(15,23,42,0.24)] ring-1 ring-slate-900/5",
            "transition-transform duration-200 ease-out motion-reduce:transition-none",
            checked ? "translate-x-5" : "translate-x-0",
          ].join(" ")}
        />
      </span>
    </button>
  );
}

function FeedbackBadge({
  busy,
  feedback,
}: {
  busy: boolean;
  feedback: Feedback | null;
}) {
  const current = busy
    ? { type: "info" as const, text: "در حال ذخیره…" }
    : feedback;
  if (!current) return null;
  return (
    <div
      role={current.type === "error" ? "alert" : "status"}
      aria-live={current.type === "error" ? "assertive" : "polite"}
      aria-atomic="true"
      className={[
        "inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold",
        current.type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : current.type === "error"
            ? "border-rose-200 bg-rose-50 text-rose-700"
            : "border-violet-200 bg-violet-50 text-violet-700",
      ].join(" ")}
    >
      {busy ? <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none" /> : null}
      <span className="truncate">{current.text}</span>
    </div>
  );
}

function StatusText({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return (
    <span
      className={[
        "inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] font-black",
        "transition-colors duration-200 motion-reduce:transition-none",
        enabled
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-500",
      ].join(" ")}
    >
      {children}
    </span>
  );
}

export function NotificationSettingsV2Panel({ scope = "user" }: { scope?: "user" | "admin" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamString = searchParams.toString();
  const endpoint = scope === "admin" ? "/api/admin/notification-settings" : "/api/me/notification-settings";
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const activeTab = normalizeNotificationSettingsTabParams(new URLSearchParams(searchParamString)).tab;
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [detailsCategory, setDetailsCategory] = useState<string | null>(null);
  const [eventSearch, setEventSearch] = useState("");
  const [contentFilter, setContentFilter] = useState<ContentFilter>("all");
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
  }, [setData, setQuietDraft, setQuietErrors]);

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
  }, [applyAuthoritative, endpoint, setFeedback, setLoading]);

  useEffect(() => scheduleEffectTask(() => load()), [load]);

  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener("ravaj:notification-settings-refresh", refresh);
    return () => window.removeEventListener("ravaj:notification-settings-refresh", refresh);
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(searchParamString);
    const normalized = normalizeNotificationSettingsTabParams(params);
    if (!normalized.invalid) return;
    return scheduleEffectTask(() => {
      const query = normalized.params.toString();
      router.replace(query ? "?" + query : "?", { scroll: false });
    });
  }, [router, searchParamString]);

  useEffect(() => {
    const node = tabRefs.current[activeTab];
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest", inline: "center" });
  }, [activeTab]);

  function selectTab(tab: NotificationSettingsTab, pushHistory = true) {
    if (tab !== "topics") {
      setExpandedCategory(null);
      setDetailsCategory(null);
      setEventSearch("");
      setContentFilter("all");
    }
    const params = new URLSearchParams(searchParamString);
    params.set("notificationTab", tab);
    const next = "?" + params.toString();
    if (pushHistory) router.push(next, { scroll: false });
    else router.replace(next, { scroll: false });
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, tab: NotificationSettingsTab) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = TAB_META.findIndex((item) => item.id === tab);
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? TAB_META.length - 1
        : event.key === "ArrowLeft"
          ? (index + 1) % TAB_META.length
          : (index - 1 + TAB_META.length) % TAB_META.length;
    const nextTab = TAB_META[nextIndex]?.id ?? "channels";
    selectTab(nextTab);
    window.requestAnimationFrame(() => tabRefs.current[nextTab]?.focus());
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
          const message = result.message || "نسخه تازه تنظیمات از سرور دریافت شد. تغییرت را دوباره اعمال کن.";
          setFeedback({ type: "info", text: message });
          showDashboardToast({ type: "warning", title: "تنظیمات هم‌زمان تغییر کرده", description: message });
          return false;
        }
        applyAuthoritative(previous);
        const message = result.message || "تغییرات ذخیره نشد و آخرین وضعیت معتبر برگردانده شد.";
        setFeedback({ type: "error", text: message });
        showDashboardToast({ type: "error", title: "تنظیمات اعلان ذخیره نشد", description: message });
        needsResync = response.status >= 500;
        return false;
      }

      const confirmed: Payload = {
        ...next,
        settings: result.settings ?? next.settings,
        etag: typeof result.etag === "number" ? result.etag : next.etag,
      };
      applyAuthoritative(confirmed);
      setFeedback({ type: "success", text: result.message || "ذخیره شد" });
      showDashboardToast({ type: "success", title: "تنظیمات اعلان ذخیره شد", description: result.message || undefined });
      return true;
    } catch {
      applyAuthoritative(previous);
      needsResync = true;
      const message = "اتصال با سرور برقرار نشد؛ وضعیت قبلی برگردانده شد و دوباره همگام می‌شود.";
      setFeedback({ type: "error", text: message });
      showDashboardToast({ type: "error", title: "اتصال به سرور برقرار نشد", description: message });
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

  function handlePushDetailModeClick(event: MouseEvent<HTMLButtonElement>) {
    const value = event.currentTarget.value === "title" ? "title" : "private";
    if (data?.settings.pushDetailMode === value) return;
    void save(
      { pushDetailMode: value },
      "push-detail",
      (payload) => ({
        ...payload,
        settings: { ...payload.settings, pushDetailMode: value },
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
    return "/me?" + params.toString();
  }, [scope, searchParams]);

  const header = (
    <header className="flex flex-col gap-3 border-b border-slate-100 px-4 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-black tracking-[-0.02em] text-slate-950 sm:text-[27px]">تنظیمات اعلان</h1>
        <p className="mt-1.5 text-sm leading-7 text-slate-500">انتخاب کن اعلان‌های رواج را کجا، چه زمانی و با چه جزئیاتی دریافت کنی.</p>
      </div>
      <FeedbackBadge busy={Boolean(busyKey)} feedback={feedback} />
    </header>
  );

  const tabs = (
    <div className="relative border-b border-slate-100 px-3 py-3 sm:px-5">
      <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div
          role="tablist"
          aria-label="بخش‌های تنظیمات اعلان"
          className="inline-flex min-w-max items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
        >
          {TAB_META.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                ref={(node) => { tabRefs.current[tab.id] = node; }}
                id={"notification-settings-tab-" + tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={"notification-settings-panel-" + tab.id}
                tabIndex={active ? 0 : -1}
                onClick={() => selectTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
                className={[
                  "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-black",
                  "transition-[background-color,color,box-shadow,transform] duration-200 ease-out",
                  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none",
                  active
                    ? "bg-white text-violet-700 shadow-[0_2px_8px_rgba(76,29,149,0.10)] ring-1 ring-slate-200/80"
                    : "text-slate-500 hover:bg-white/80 hover:text-slate-900 active:scale-[0.98] motion-reduce:active:scale-100",
                ].join(" ")}
              >
                <Icon className={active ? "h-4 w-4 text-violet-600" : "h-4 w-4 text-slate-400"} aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-white to-transparent sm:hidden"
      />
    </div>
  );

  if (loading && !data) {
    return (
      <div className="mx-auto w-full max-w-[1040px] overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-[0_12px_36px_rgba(42,32,72,0.06)]" data-testid="notification-settings-panel">
        {header}
        {tabs}
        <div className="space-y-3 p-4 sm:p-6" aria-busy="true" aria-label="در حال بارگذاری تنظیمات اعلان">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-[1040px] overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-[0_12px_36px_rgba(42,32,72,0.06)]" data-testid="notification-settings-panel">
        {header}
        {tabs}
        <div className="p-4 sm:p-6">
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold leading-7 text-rose-700">
            {feedback?.text || "تنظیمات اعلان در دسترس نیست."}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 min-h-11 cursor-pointer rounded-xl bg-violet-700 px-4 text-sm font-black text-white transition-colors duration-200 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
          >
            تلاش دوباره
          </button>
        </div>
      </div>
    );
  }

  const currentData = data;

  function renderChannels() {
    const rows: Array<{
      key: EditableChannel;
      icon: LucideIcon;
      title: string;
      description: string;
    }> = [
      {
        key: "in_app",
        icon: Bell,
        title: "داخل رواج",
        description: "اعلان‌های مهم حسابت داخل رواج می‌مانند تا هر وقت خواستی به آن‌ها برگردی.",
      },
      {
        key: "email",
        icon: Mail,
        title: "ایمیل",
        description: currentData.capabilities.verifiedEmail
          ? "اعلان‌های فعال به ایمیل تأییدشده حسابت ارسال می‌شوند."
          : "برای دریافت اعلان ایمیلی، اول ایمیل حسابت را تأیید کن.",
      },
      {
        key: "push",
        icon: Smartphone,
        title: "اعلان روی دستگاه",
        description: currentData.capabilities.pushServerConfigured
          ? "برای دریافت اعلان روی دستگاه، این گزینه و اجازه اعلان در مرورگر باید هر دو فعال باشند."
          : "اعلان روی دستگاه فعلاً آماده نیست. کمی بعد دوباره امتحان کن.",
      },
    ];

    return (
      <div
        id="notification-settings-panel-channels"
        role="tabpanel"
        aria-labelledby="notification-settings-tab-channels"
        tabIndex={0}
        data-testid="notification-tab-channels"
        className="dashboard-panel-enter p-4 outline-none motion-reduce:animate-none sm:p-6"
      >
        <div className="mb-5">
          <h2 className="text-lg font-black text-slate-950">روش‌های دریافت</h2>
          <p className="mt-1 text-sm leading-7 text-slate-500">روش‌های دریافت را جداگانه مدیریت کن؛ تنظیم هر موضوع هم از تب «موضوع‌ها» در دسترس است.</p>
        </div>

        <div className="space-y-2">
          {rows.map((row) => {
            const Icon = row.icon;
            const checked = currentData.settings.channels[row.key];
            const emailDisabled = row.key === "email" && !currentData.capabilities.verifiedEmail;
            return (
              <div
                key={row.key}
                className={[
                  "group flex min-w-0 items-center gap-3 rounded-2xl border bg-white p-3.5 sm:gap-4 sm:p-4",
                  "transition-[border-color,box-shadow,background-color] duration-200 ease-out motion-reduce:transition-none",
                  emailDisabled
                    ? "border-slate-200 bg-slate-50/70"
                    : "border-slate-200/90 hover:border-violet-200 hover:shadow-[0_8px_24px_rgba(76,29,149,0.06)]",
                ].join(" ")}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-violet-100 bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="text-base font-black text-slate-900">{row.title}</h3>
                      <StatusText enabled={checked && !emailDisabled}>{checked && !emailDisabled ? "فعال" : "غیرفعال"}</StatusText>
                    </div>
                    <p className="mt-1 text-sm leading-7 text-slate-500">{row.description}</p>

                    {row.key === "email" && currentData.capabilities.verifiedEmail && currentData.capabilities.email ? (
                      <p dir="ltr" className="mt-1 break-all text-left text-sm font-semibold text-slate-700">
                        {currentData.capabilities.email}
                      </p>
                    ) : null}

                    {row.key === "email" && emailDisabled && verifyEmailHref ? (
                      <Link
                        href={verifyEmailHref}
                        className="mt-2 inline-flex min-h-11 cursor-pointer items-center text-sm font-black text-violet-700 underline decoration-violet-200 underline-offset-4 transition-colors duration-200 hover:text-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none"
                      >
                        رفتن به تأیید ایمیل حساب
                      </Link>
                    ) : null}

                    {row.key === "push" ? (
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="text-xs font-bold text-slate-500">
                          {currentData.capabilities.activePushDevices > 0
                            ? toFaNumber(currentData.capabilities.activePushDevices) + " دستگاه فعال"
                            : "هنوز دستگاهی برای دریافت اعلان وصل نیست"}
                        </span>
                        <button
                          type="button"
                          onClick={() => selectTab("devices")}
                          className="min-h-11 cursor-pointer rounded-xl px-2 text-sm font-black text-violet-700 transition-colors duration-200 hover:bg-violet-50 hover:text-violet-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none"
                        >
                          مدیریت دستگاه‌ها
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-center self-start pt-0.5 sm:self-center sm:pt-0">
                  <GlobalSwitch
                    checked={checked}
                    disabled={Boolean(busyKey) || emailDisabled}
                    label={"دریافت اعلان از " + row.title}
                    onClick={() => void save(
                      { channels: { [row.key]: !checked } },
                      "channel:" + row.key,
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

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-500">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>اعلان پیامکی فعلاً ارائه نمی‌شود.</span>
        </div>
      </div>
    );
  }

  function renderDevices() {
    return (
      <div
        id="notification-settings-panel-devices"
        role="tabpanel"
        aria-labelledby="notification-settings-tab-devices"
        tabIndex={0}
        data-testid="notification-tab-devices"
        className="dashboard-panel-enter p-4 outline-none motion-reduce:animate-none sm:p-6"
      >
        <PushDeviceManager scope={scope} />
      </div>
    );
  }

  function categoryEvents(category: Category) {
    const query = eventSearch.trim().toLocaleLowerCase("fa");
    return category.events.filter((event) => {
      const group = contentEventGroup(event.type);
      const groupMatches = category.key !== "content_review" || contentFilter === "all" || group === contentFilter;
      if (!groupMatches) return false;
      if (!query) return true;
      return event.label.toLocaleLowerCase("fa").includes(query) || event.type.toLowerCase().includes(query);
    });
  }

  function renderEventControls(category: Category, event: CatalogEvent, compact = false) {
    return (["in_app", "email", "push"] as const).map((channel) => {
      const selected = currentData.settings.events[event.type]?.[channel] ?? "inherit";
      const categoryOverride = currentData.settings.categories[category.key]?.[channel] ?? "inherit";
      const effective = effectiveNotificationSelection({
        channelEnabled: currentData.settings.channels[channel],
        eventOverride: selected,
        categoryOverride,
        defaultEnabled: event.defaultChannels[channel],
      });
      return (
        <div key={channel} className={compact ? "min-w-0" : "min-w-0 px-2 py-3"}>
          {compact ? <label className="mb-1.5 block text-xs font-bold text-slate-500">{CHANNEL_LABELS[channel]}</label> : null}
          <OverrideSelect
            value={selected}
            disabled={Boolean(busyKey)}
            inheritLabel="پیروی از موضوع"
            label={event.label + "، " + CHANNEL_LABELS[channel]}
            onChange={(value) => void save(
              { events: { [event.type]: { [channel]: value } } },
              "event:" + event.type + ":" + channel,
              (current) => ({
                ...current,
                settings: {
                  ...current.settings,
                  events: {
                    ...current.settings.events,
                    [event.type]: {
                      ...(current.settings.events[event.type] ?? {}),
                      [channel]: value,
                    },
                  },
                },
              }),
            )}
          />
          <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
            موثر: <span className={effective.enabled ? "font-black text-emerald-700" : "font-black text-slate-600"}>{effective.enabled ? "روشن" : "خاموش"}</span>
            <span aria-hidden="true"> · </span>
            {sourceLabel(effective.source)}
          </p>
        </div>
      );
    });
  }

  function renderTopics() {
    return (
      <div
        id="notification-settings-panel-topics"
        role="tabpanel"
        aria-labelledby="notification-settings-tab-topics"
        tabIndex={0}
        data-testid="notification-tab-topics"
        className="dashboard-panel-enter p-4 outline-none motion-reduce:animate-none sm:p-6"
      >
        <div className="mb-5">
          <h2 className="text-lg font-black text-slate-950">موضوع‌ها</h2>
          <p className="mt-1 text-sm leading-7 text-slate-500">ابتدا تنظیم کلی هر موضوع را مشخص کن؛ جزئیات رویدادها فقط وقتی خودت بخواهی باز می‌شوند.</p>
        </div>

        <div className="space-y-3">
          {categoryRows.map((category) => {
            const meta = CATEGORY_META[category.key];
            const Icon = meta.icon;
            const open = expandedCategory === category.key;
            const detailsOpen = detailsCategory === category.key;
            const customCount = customizationCount(category, currentData.settings);
            const visibleEvents = categoryEvents(category);
            const groupCounts = category.key === "content_review"
              ? {
                  product: category.events.filter((event) => contentEventGroup(event.type) === "product").length,
                  need: category.events.filter((event) => contentEventGroup(event.type) === "need").length,
                  campaign: category.events.filter((event) => contentEventGroup(event.type) === "campaign").length,
                }
              : null;
            const bodyId = "notification-category-body-" + category.key;
            const detailsId = "notification-category-details-" + category.key;

            return (
              <section key={category.key} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={bodyId}
                  onClick={() => {
                    const next = open ? null : category.key;
                    setExpandedCategory(next);
                    setDetailsCategory(null);
                    setEventSearch("");
                    setContentFilter("all");
                  }}
                  className="flex min-h-[72px] w-full cursor-pointer items-center gap-3 px-4 py-3 text-right transition-colors duration-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-violet-100 motion-reduce:transition-none"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-base font-black text-slate-900">{meta.label}</span>
                      <span className="text-xs font-bold text-slate-400">{toFaNumber(category.events.length)} رویداد</span>
                      <span className={customCount > 0 ? "text-xs font-black text-violet-700" : "text-xs font-bold text-slate-400"}>
                        {customCount > 0 ? toFaNumber(customCount) + " شخصی‌سازی" : "پیش‌فرض رواج"}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm leading-6 text-slate-500">{meta.description}</span>
                  </span>
                  <ChevronDown
                    className={[
                      "h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 motion-reduce:transition-none",
                      open ? "rotate-180" : "",
                    ].join(" ")}
                    aria-hidden="true"
                  />
                </button>

                {open ? (
                  <div id={bodyId} className="border-t border-slate-100 p-4 sm:p-5">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">تنظیم کلی این موضوع</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-500">رویدادهایی که استثنا ندارند از این انتخاب‌ها پیروی می‌کنند.</p>
                      <div className="mt-3 grid gap-3 md:grid-cols-3">
                        {(["in_app", "email", "push"] as const).map((channel) => {
                          const selected = currentData.settings.categories[category.key]?.[channel] ?? "inherit";
                          return (
                            <label key={channel} className="min-w-0">
                              <span className="mb-1.5 block text-xs font-bold text-slate-500">{CHANNEL_LABELS[channel]}</span>
                              <OverrideSelect
                                value={selected}
                                disabled={Boolean(busyKey)}
                                inheritLabel="پیش‌فرض رواج"
                                label={meta.label + "، " + CHANNEL_LABELS[channel]}
                                onChange={(value) => void save(
                                  { categories: { [category.key]: { [channel]: value } } },
                                  "category:" + category.key + ":" + channel,
                                  (current) => ({
                                    ...current,
                                    settings: {
                                      ...current.settings,
                                      categories: {
                                        ...current.settings.categories,
                                        [category.key]: {
                                          ...(current.settings.categories[category.key] ?? {}),
                                          [channel]: value,
                                        },
                                      },
                                    },
                                  }),
                                )}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        aria-expanded={detailsOpen}
                        aria-controls={detailsId}
                        onClick={() => {
                          setDetailsCategory(detailsOpen ? null : category.key);
                          setEventSearch("");
                          setContentFilter("all");
                        }}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-700 transition-colors duration-200 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none"
                      >
                        تنظیم جزئیات رویدادها ({toFaNumber(category.events.length)})
                        <ChevronDown
                          className={[
                            "h-4 w-4 transition-transform duration-200 motion-reduce:transition-none",
                            detailsOpen ? "rotate-180" : "",
                          ].join(" ")}
                          aria-hidden="true"
                        />
                      </button>

                      {detailsOpen ? (
                        <div id={detailsId} className="mt-4">
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <label className="relative block min-w-0 flex-1 lg:max-w-[360px]">
                              <span className="sr-only">جست‌وجوی رویدادها</span>
                              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                              <input
                                value={eventSearch}
                                onChange={(event) => setEventSearch(event.target.value)}
                                placeholder="جست‌وجوی رویداد"
                                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pr-9 pl-10 text-base text-slate-800 outline-none transition-colors duration-200 placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 motion-reduce:transition-none"
                              />
                              {eventSearch ? (
                                <button
                                  type="button"
                                  aria-label="پاک‌کردن جست‌وجو"
                                  onClick={() => setEventSearch("")}
                                  className="absolute left-1 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              ) : null}
                            </label>

                            {groupCounts ? (
                              <div className="flex flex-wrap gap-2" aria-label="فیلتر نوع محتوای رویداد">
                                {([
                                  ["all", "همه", category.events.length],
                                  ["product", "محصول", groupCounts.product],
                                  ["need", "نیاز", groupCounts.need],
                                  ["campaign", "کمپین", groupCounts.campaign],
                                ] as Array<[ContentFilter, string, number]>).map(([key, label, count]) => {
                                  const active = contentFilter === key;
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => setContentFilter(key)}
                                      className={[
                                        "min-h-11 cursor-pointer rounded-xl border px-3 text-sm font-bold transition-colors duration-200",
                                        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none",
                                        active
                                          ? "border-violet-200 bg-violet-50 text-violet-800"
                                          : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:text-violet-700",
                                      ].join(" ")}
                                    >
                                      {label} ({toFaNumber(count)})
                                    </button>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>

                          {visibleEvents.length === 0 ? (
                            <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                              <p className="text-sm font-bold text-slate-500">رویدادی با این جست‌وجو و فیلتر پیدا نشد.</p>
                              <button
                                type="button"
                                onClick={() => {
                                  setEventSearch("");
                                  setContentFilter("all");
                                }}
                                className="mt-2 min-h-11 cursor-pointer rounded-xl px-3 text-sm font-black text-violet-700 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 motion-reduce:transition-none"
                              >
                                پاک‌کردن فیلترها
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="mt-4 hidden overflow-hidden rounded-xl border border-slate-200 min-[1180px]:block">
                                <div className="grid grid-cols-[minmax(220px,1.5fr)_repeat(3,minmax(150px,1fr))] bg-slate-50 px-3 text-xs font-black text-slate-500">
                                  <div className="px-2 py-3">رویداد</div>
                                  <div className="px-2 py-3">داخل رواج</div>
                                  <div className="px-2 py-3">ایمیل</div>
                                  <div className="px-2 py-3">اعلان دستگاه</div>
                                </div>
                                <div className="divide-y divide-slate-100">
                                  {visibleEvents.map((event) => (
                                    <div key={event.type} className="grid grid-cols-[minmax(220px,1.5fr)_repeat(3,minmax(150px,1fr))] items-start px-3">
                                      <div className="min-w-0 px-2 py-4">
                                        <p className="text-sm font-black leading-6 text-slate-800">{event.label}</p>
                                      </div>
                                      {renderEventControls(category, event)}
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="mt-4 space-y-3 min-[1180px]:hidden">
                                {visibleEvents.map((event) => (
                                  <article key={event.type} className="rounded-xl border border-slate-200 p-3">
                                    <h4 className="text-sm font-black leading-6 text-slate-800">{event.label}</h4>
                                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                                      {renderEventControls(category, event, true)}
                                    </div>
                                  </article>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  function renderPrivacy() {
    const summary = quietHoursSummary(quietDraft);
    return (
      <div
        id="notification-settings-panel-privacy"
        role="tabpanel"
        aria-labelledby="notification-settings-tab-privacy"
        tabIndex={0}
        data-testid="notification-tab-privacy"
        className="dashboard-panel-enter p-4 outline-none motion-reduce:animate-none sm:p-6"
      >
        <div className="mb-5">
          <h2 className="text-lg font-black text-slate-950">زمان و حریم خصوصی</h2>
          <p className="mt-1 text-sm leading-7 text-slate-500">زمان ارسال و میزان جزئیات اعلان‌های دستگاه را مدیریت کن.</p>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 p-4 sm:p-5" aria-labelledby="quiet-hours-title">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 id="quiet-hours-title" className="text-base font-black text-slate-900">ساعت‌های سکوت</h3>
                <p className="mt-1 text-sm leading-7 text-slate-500">در این بازه، ایمیل و اعلان دستگاه تا پایان سکوت به تعویق می‌افتند.</p>
              </div>
              <GlobalSwitch
                checked={quietDraft.enabled}
                disabled={Boolean(busyKey)}
                label="فعال‌کردن ساعت‌های سکوت"
                onClick={() => persistQuietDraft({ ...quietDraft, enabled: !quietDraft.enabled }, "quiet:enabled")}
              />
            </div>

            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-600">
              <span className="font-black">{quietDraft.enabled ? "فعال" : "خاموش"}</span>
              <span aria-hidden="true"> · </span>
              <span>{summary}</span>
            </div>

            {quietDraft.enabled ? (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-bold text-slate-600">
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
                    {quietErrors.start ? <span id="quiet-start-error" className="mt-1 block text-xs font-bold leading-5 text-rose-600">{quietErrors.start}</span> : null}
                  </label>

                  <label className="text-sm font-bold text-slate-600">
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
                    {quietErrors.end ? <span id="quiet-end-error" className="mt-1 block text-xs font-bold leading-5 text-rose-600">{quietErrors.end}</span> : null}
                  </label>
                </div>

                <label className="mt-3 block text-sm font-bold text-slate-600">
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
                  {quietErrors.timezone ? <span id="quiet-timezone-error" className="mt-1 block text-xs font-bold leading-5 text-rose-600">{quietErrors.timezone}</span> : null}
                </label>

                <fieldset className="mt-4">
                  <legend className="text-sm font-black text-slate-800">کانال‌های تحت تأثیر</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {(["email", "push"] as const).map((channel) => {
                      const active = quietDraft.channels[channel];
                      return (
                        <button
                          key={channel}
                          type="button"
                          role="switch"
                          aria-checked={active}
                          disabled={Boolean(busyKey)}
                          onClick={() => persistQuietDraft({
                            ...quietDraft,
                            channels: { ...quietDraft.channels, [channel]: !active },
                          }, "quiet:" + channel)}
                          className={[
                            "min-h-11 cursor-pointer rounded-xl border px-3 text-sm font-bold transition-colors duration-200",
                            "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none",
                            active
                              ? "border-violet-200 bg-violet-50 text-violet-800"
                              : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:text-violet-700",
                          ].join(" ")}
                        >
                          {(channel === "email" ? "ایمیل" : "اعلان دستگاه") + " · " + (active ? "روشن" : "خاموش")}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 p-4 sm:p-5" aria-labelledby="push-privacy-title">
            <h3 id="push-privacy-title" className="text-base font-black text-slate-900">محتوای اعلان روی دستگاه</h3>
            <p className="mt-1 text-sm leading-7 text-slate-500">فقط محتوای ارسالی رواج را کنترل می‌کند؛ تنظیمات صفحه قفل و نمایش سیستم‌عامل در اختیار خود دستگاه است.</p>

            <div role="radiogroup" aria-label="میزان جزئیات اعلان دستگاه" className="mt-4 grid gap-3">
              {([
                {
                  value: "private" as const,
                  title: "محتوای خصوصی",
                  description: "جزئیات حساس نمایش داده نمی‌شود.",
                  previewTitle: "یک اعلان جدید در رواج داری",
                  previewBody: "برای دیدن جزئیات، رواج را باز کن.",
                },
                {
                  value: "title" as const,
                  title: "نمایش عنوانِ مجاز",
                  description: "عنوان فقط برای رویدادهایی که نمایش عنوان برایشان مجاز است دیده می‌شود.",
                  previewTitle: "انتشار محصول",
                  previewBody: "نمونهٔ نمایشی؛ محتوای حساس واقعی استفاده نمی‌شود.",
                },
              ]).map((option) => {
                const selected = currentData.settings.pushDetailMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    value={option.value}
                    aria-checked={selected}
                    disabled={Boolean(busyKey)}
                    onClick={handlePushDetailModeClick}
                    className={[
                      "min-h-11 cursor-pointer rounded-2xl border p-3 text-right transition-colors duration-200",
                      "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none",
                      selected
                        ? "border-violet-300 bg-violet-50"
                        : "border-slate-200 bg-white hover:border-violet-200 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <span className="flex items-start gap-3">
                      <span className={["mt-1 h-4 w-4 shrink-0 rounded-full border-4", selected ? "border-violet-700 bg-white" : "border-slate-300 bg-white"].join(" ")} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-black text-slate-900">{option.title}</span>
                        <span className="mt-1 block text-sm leading-6 text-slate-500">{option.description}</span>
                        <span className="mt-3 block rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                          <span className="block text-[11px] font-bold text-slate-400">پیش‌نمایش نمونه</span>
                          <span className="mt-1 block text-sm font-black text-slate-800">{option.previewTitle}</span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">{option.previewBody}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mx-auto w-full max-w-[1040px] min-w-0 overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-[0_12px_36px_rgba(42,32,72,0.06)]"
      data-testid="notification-settings-panel"
    >
      {header}
      {tabs}
      {activeTab === "channels" ? renderChannels() : null}
      {activeTab === "devices" ? renderDevices() : null}
      {activeTab === "topics" ? renderTopics() : null}
      {activeTab === "privacy" ? renderPrivacy() : null}
    </div>
  );
}
