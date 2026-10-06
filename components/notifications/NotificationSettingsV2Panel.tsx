"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, ChevronDown, Mail, MessageSquareOff, Smartphone } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { PushDeviceManager } from "@/components/notifications/PushDeviceManager";

type Channel = "in_app" | "email" | "push" | "sms";
type Override = "on" | "off" | "inherit";
type Settings = {
  version: 2;
  channels: Record<Channel, boolean>;
  categories: Record<string, Partial<Record<Channel, Override>>>;
  events: Record<string, Partial<Record<Channel, Override>>>;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
    channels: { email: boolean; push: boolean };
  };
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

const CATEGORY_LABELS: Record<string, string> = {
  admin_operations: "عملیات مدیریتی",
  content_review: "نتیجهٔ بررسی محتوای من",
  payments_rewards: "پرداخت و پاداش",
  support: "پشتیبانی",
  subscription_access: "اشتراک و دسترسی",
  account_security: "امنیت حساب",
  activity_digest: "فعالیت‌ها و جمع‌بندی اختیاری",
};

const CHANNEL_LABELS: Record<Exclude<Channel, "sms">, string> = {
  in_app: "داخل رواج",
  email: "ایمیل",
  push: "اعلان دستگاه",
};

function overrideLabel(value: Override) {
  return value === "on" ? "روشن" : value === "off" ? "خاموش" : "پیروی از دسته";
}

function categoryOverrideLabel(value: Override) {
  return value === "on" ? "روشن" : value === "off" ? "خاموش" : "پیش‌فرض رواج";
}

function nextOverride(value: Override): Override {
  return value === "inherit" ? "on" : value === "on" ? "off" : "inherit";
}

export function NotificationSettingsV2Panel({ scope = "user" }: { scope?: "user" | "admin" }) {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>("content_review");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const endpoint = scope === "admin" ? "/api/admin/notification-settings" : "/api/me/notification-settings";
      const response = await fetch(endpoint, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("دریافت تنظیمات اعلان انجام نشد.");
      setData(await response.json() as Payload);
    } catch (error) {
      setFeedback({ type: "error", text: error instanceof Error ? error.message : "دریافت تنظیمات اعلان انجام نشد." });
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => scheduleEffectTask(load), [load]);
  useEffect(() => {
    const refresh = () => { void load(); };
    window.addEventListener("ravaj:notification-settings-refresh", refresh);
    return () => window.removeEventListener("ravaj:notification-settings-refresh", refresh);
  }, [load]);

  const save = async (patch: Record<string, unknown>, key: string, optimistic: (current: Payload) => Payload) => {
    if (!data || busyKey) return;
    const previous = data;
    const next = optimistic(data);
    setData(next);
    setBusyKey(key);
    setFeedback(null);
    try {
      const endpoint = scope === "admin" ? "/api/admin/notification-settings" : "/api/me/notification-settings";
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ etag: previous.etag, patch }),
      });
      const result = await response.json().catch(() => ({})) as Partial<Payload> & { message?: string };
      if (!response.ok) {
        if (result.settings && typeof result.etag === "number") {
          setData({ ...previous, settings: result.settings, etag: result.etag });
        } else {
          setData(previous);
        }
        throw new Error(result.message || "تغییرات ذخیره نشد.");
      }
      setData({ ...next, settings: result.settings ?? next.settings, etag: result.etag ?? next.etag });
      setFeedback({ type: "success", text: result.message || "تنظیمات اعلان ذخیره شد." });
    } catch (error) {
      if (data === next) setData(previous);
      setFeedback({ type: "error", text: error instanceof Error ? error.message : "تغییرات ذخیره نشد." });
    } finally {
      setBusyKey(null);
    }
  };

  const categoryRows = useMemo(
    () => (data?.catalog ?? []).filter((category) => CATEGORY_LABELS[category.key]),
    [data?.catalog],
  );

  if (loading) {
    return <div className="grid gap-3">{[0, 1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-[22px] bg-slate-100" />)}</div>;
  }
  if (!data) {
    return <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-bold text-rose-700">{feedback?.text || "تنظیمات اعلان در دسترس نیست."}</div>;
  }

  const channelCards = [
    { key: "in_app" as const, title: "داخل رواج", description: "اعلان‌ها را در مرکز اعلان حسابت ببین.", icon: Bell, disabled: false },
    {
      key: "email" as const,
      title: "ایمیل",
      description: data.capabilities.verifiedEmail
        ? `ارسال به ${data.capabilities.email || "ایمیل تأییدشدهٔ حساب"}`
        : "برای دریافت ایمیل، اول ایمیل حسابت را تأیید کن.",
      icon: Mail,
      disabled: !data.capabilities.verifiedEmail,
    },
    {
      key: "push" as const,
      title: "اعلان دستگاه",
      description: data.capabilities.activePushDevices > 0
        ? `${data.capabilities.activePushDevices.toLocaleString("fa-IR")} دستگاه فعال`
        : "هنوز دستگاهی فعال نشده است. اتصال دستگاه در مرحلهٔ Push انجام می‌شود.",
      icon: Smartphone,
      disabled: false,
    },
  ];

  return (
    <div className="space-y-5">
      {feedback ? (
        <div role="status" aria-live="polite" className={`rounded-2xl border px-4 py-3 text-xs font-bold ${feedback.type === "success" ? "border-emerald-100 bg-emerald-50 text-emerald-700" : "border-rose-100 bg-rose-50 text-rose-700"}`}>
          {feedback.text}
        </div>
      ) : null}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" aria-label="کانال‌های اعلان">
        {channelCards.map((card) => {
          const Icon = card.icon;
          const checked = data.settings.channels[card.key];
          return (
            <article key={card.key} className="rounded-[22px] border border-slate-100 bg-white p-4">
              <div className="flex min-h-11 items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-slate-900">{card.title}</h3>
                  <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{card.description}</p>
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
                    (current) => ({ ...current, settings: { ...current.settings, channels: { ...current.settings.channels, [card.key]: !checked } } }),
                  )}
                  className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full p-1 transition duration-150 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-45 ${checked ? "bg-violet-700" : "bg-slate-200"}`}
                >
                  <span className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-150 motion-reduce:transition-none ${checked ? "-translate-x-6" : "translate-x-0"}`} />
                </button>
              </div>
            </article>
          );
        })}

        <article className="rounded-[22px] border border-slate-100 bg-slate-50 p-4">
          <div className="flex min-h-11 items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-100 text-slate-500"><MessageSquareOff className="h-5 w-5" /></span>
            <div>
              <h3 className="text-sm font-black text-slate-900">پیامک</h3>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">زیرساخت آماده است؛ ارسال اعلان پیامکی فعلاً غیرفعال است.</p>
            </div>
          </div>
        </article>
      </section>

      <PushDeviceManager scope={scope} />

      <section className="rounded-[24px] border border-slate-100 bg-white p-4 sm:p-5">
        <h2 className="text-base font-black text-slate-900">چه اعلان‌هایی دریافت کنم؟</h2>
        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">هر موضوع و هر رویداد را برای ایمیل، داخل رواج و اعلان دستگاه جدا تنظیم کن.</p>

        <div className="mt-4 grid gap-3">
          {categoryRows.map((category) => {
            const open = expanded === category.key;
            return (
              <div key={category.key} className="overflow-hidden rounded-[20px] border border-slate-100">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpanded(open ? null : category.key)}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-right focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200"
                >
                  <span className="flex-1 text-sm font-black text-slate-900">{CATEGORY_LABELS[category.key]}</span>
                  <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
                </button>
                {open ? (
                  <div className="border-t border-slate-100 p-3">
                    <div className="mb-3 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                      <p className="text-xs font-black text-violet-900">تنظیم خودِ موضوع</p>
                      <p className="mt-1 text-[11px] font-bold leading-5 text-violet-700">این انتخاب روی همه رویدادهای این موضوع اعمال می‌شود؛ هر رویداد می‌تواند پایین‌تر استثنا داشته باشد.</p>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {(["in_app", "email", "push"] as const).map((channel) => {
                          const value = data.settings.categories[category.key]?.[channel] ?? "inherit";
                          return (
                            <button
                              key={channel}
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => {
                                const nextValue = nextOverride(value);
                                void save(
                                  { categories: { [category.key]: { [channel]: nextValue } } },
                                  `category:${category.key}:${channel}`,
                                  (current) => ({
                                    ...current,
                                    settings: {
                                      ...current.settings,
                                      categories: {
                                        ...current.settings.categories,
                                        [category.key]: { ...(current.settings.categories[category.key] ?? {}), [channel]: nextValue },
                                      },
                                    },
                                  }),
                                );
                              }}
                              className="min-h-11 cursor-pointer rounded-xl border border-violet-100 bg-white px-3 py-2 text-right text-[11px] font-bold text-violet-700 transition hover:border-violet-300 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span className="block text-slate-900">{CHANNEL_LABELS[channel]}</span>
                              <span className="mt-0.5 block">{categoryOverrideLabel(value)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid gap-3">
                      {category.events.map((event) => (
                        <div key={event.type} className="rounded-2xl bg-slate-50 p-3">
                          <p className="text-xs font-black text-slate-800">{event.label}</p>
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {(["in_app", "email", "push"] as const).map((channel) => {
                              const value = data.settings.events[event.type]?.[channel] ?? "inherit";
                              return (
                                <button
                                  key={channel}
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => {
                                    const nextValue = nextOverride(value);
                                    void save(
                                      { events: { [event.type]: { [channel]: nextValue } } },
                                      `event:${event.type}:${channel}`,
                                      (current) => ({
                                        ...current,
                                        settings: {
                                          ...current.settings,
                                          events: {
                                            ...current.settings.events,
                                            [event.type]: { ...(current.settings.events[event.type] ?? {}), [channel]: nextValue },
                                          },
                                        },
                                      }),
                                    );
                                  }}
                                  className="min-h-11 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-right text-[11px] font-bold text-slate-600 transition hover:border-violet-200 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <span className="block text-slate-900">{CHANNEL_LABELS[channel]}</span>
                                  <span className="mt-0.5 block">{overrideLabel(value)}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-[24px] border border-slate-100 bg-white p-4 sm:p-5">
        <h2 className="text-base font-black text-slate-900">زمان و حریم خصوصی</h2>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-100 p-4">
            <div className="flex items-center justify-between gap-3">
              <div><p className="text-xs font-black text-slate-800">سکوت زمانی</p><p className="mt-1 text-[11px] font-bold text-slate-500">ایمیل و Push تا پایان این بازه به تعویق می‌افتند؛ اعلان داخل رواج فوری می‌ماند.</p></div>
              <button type="button" role="switch" aria-checked={data.settings.quietHours.enabled} disabled={Boolean(busyKey)}
                onClick={() => {
                  const quietHours={...data.settings.quietHours,enabled:!data.settings.quietHours.enabled};
                  void save({quietHours},"quiet:enabled",(current)=>({...current,settings:{...current.settings,quietHours}}));
                }}
                className={`relative h-8 w-14 shrink-0 rounded-full p-1 transition disabled:opacity-50 ${data.settings.quietHours.enabled?"bg-violet-700":"bg-slate-200"}`}>
                <span className={`block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${data.settings.quietHours.enabled?"-translate-x-6":"translate-x-0"}`} />
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-[11px] font-black text-slate-600">شروع<input type="time" value={data.settings.quietHours.start} disabled={Boolean(busyKey)}
                onChange={(event)=>{const quietHours={...data.settings.quietHours,start:event.target.value};void save({quietHours},"quiet:start",(current)=>({...current,settings:{...current.settings,quietHours}}));}}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3" /></label>
              <label className="text-[11px] font-black text-slate-600">پایان<input type="time" value={data.settings.quietHours.end} disabled={Boolean(busyKey)}
                onChange={(event)=>{const quietHours={...data.settings.quietHours,end:event.target.value};void save({quietHours},"quiet:end",(current)=>({...current,settings:{...current.settings,quietHours}}));}}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3" /></label>
            </div>
            <label className="mt-3 block text-[11px] font-black text-slate-600">منطقه زمانی<input value={data.settings.quietHours.timezone} disabled={Boolean(busyKey)}
              onChange={(event)=>setData((current)=>current?{...current,settings:{...current.settings,quietHours:{...current.settings.quietHours,timezone:event.target.value}}}:current)}
              onBlur={(event)=>{const quietHours={...data.settings.quietHours,timezone:event.target.value};void save({quietHours},"quiet:timezone",(current)=>({...current,settings:{...current.settings,quietHours}}));}}
              placeholder="Asia/Tehran" dir="ltr" className="mt-1 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-left" /></label>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["email","push"] as const).map((channel)=><button key={channel} type="button" disabled={Boolean(busyKey)}
                onClick={()=>{const quietHours={...data.settings.quietHours,channels:{...data.settings.quietHours.channels,[channel]:!data.settings.quietHours.channels[channel]}};void save({quietHours},`quiet:${channel}`,(current)=>({...current,settings:{...current.settings,quietHours}}));}}
                className={`min-h-10 rounded-xl border px-3 text-xs font-black ${data.settings.quietHours.channels[channel]?"border-violet-200 bg-violet-50 text-violet-700":"border-slate-200 text-slate-500"}`}>
                {channel==="email"?"تعویق ایمیل":"تعویق Push"}
              </button>)}
            </div>
          </div>
          <label className="rounded-2xl border border-slate-100 p-4">
            <span className="text-xs font-black text-slate-800">نمایش جزئیات روی اعلان دستگاه</span>
            <select value={data.settings.pushDetailMode} disabled={Boolean(busyKey)}
              onChange={(event)=>{const value=event.target.value==="title"?"title":"private";void save({pushDetailMode:value},"push-detail",(current)=>({...current,settings:{...current.settings,pushDetailMode:value}}));}}
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold outline-none focus:border-violet-400">
              <option value="private">متن عمومی و خصوصی‌تر</option><option value="title">نمایش عنوان مجاز محتوا</option>
            </select>
            <p className="mt-3 text-xs font-bold leading-6 text-violet-800">خاموش‌کردن یک رویداد یا کانال فقط ارسال آینده را متوقف می‌کند؛ سابقهٔ تصمیم و عملیات از بین نمی‌رود.</p>
          </label>
        </div>
      </section>
    </div>
  );
}
