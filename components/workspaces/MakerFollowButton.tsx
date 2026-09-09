"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  BellRing,
  Loader2,
  Package,
  Rocket,
  Sparkles,
} from "lucide-react";

type FollowPreferences = {
  newProducts: boolean;
  newCampaigns: boolean;
  updates: boolean;
  importantActivity: boolean;
};

const DEFAULT_PREFERENCES: FollowPreferences = {
  newProducts: true,
  newCampaigns: true,
  updates: true,
  importantActivity: true,
};

const preferenceItems = [
  {
    key: "newProducts" as const,
    label: "انتشار محصول جدید",
    description: "وقتی این سازنده محصول تازه‌ای منتشر کند.",
    icon: Package,
  },
  {
    key: "newCampaigns" as const,
    label: "ایجاد همراهی جدید",
    description: "وقتی همراهی تازه‌ای از این سازنده آغاز شود.",
    icon: Rocket,
  },
  {
    key: "updates" as const,
    label: "انتشار Update",
    description: "وقتی برای همراهی‌های این سازنده آپدیت منتشر شود.",
    icon: Activity,
  },
  {
    key: "importantActivity" as const,
    label: "فعالیت مهم Maker",
    description: "فعالیت عمومی مهم مثل انتشار یک نیاز تازه.",
    icon: Sparkles,
  },
];

function normalizePreferences(value: unknown): FollowPreferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_PREFERENCES;
  const source = value as Record<string, unknown>;
  return {
    newProducts: typeof source.newProducts === "boolean" ? source.newProducts : true,
    newCampaigns: typeof source.newCampaigns === "boolean" ? source.newCampaigns : true,
    updates: typeof source.updates === "boolean" ? source.updates : true,
    importantActivity: typeof source.importantActivity === "boolean" ? source.importantActivity : true,
  };
}

export default function MakerFollowButton({
  slug,
  initialActive = false,
  initialCount = 0,
}: {
  slug: string;
  initialActive?: boolean;
  initialCount?: number;
}) {
  const [active, setActive] = useState(initialActive);
  const [count, setCount] = useState(initialCount);
  const [preferences, setPreferences] = useState<FollowPreferences>(DEFAULT_PREFERENCES);
  const [panelOpen, setPanelOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savingKey, setSavingKey] = useState<keyof FollowPreferences | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/makers/${encodeURIComponent(slug)}/follow`, {
      credentials: "include",
      cache: "no-store",
    })
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        setActive(Boolean(data.active));
        setCount(Number(data.count ?? 0));
        setPreferences(normalizePreferences(data.preferences));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [slug]);

  async function postFollowState(nextActive: boolean, nextPreferences?: FollowPreferences) {
    const response = await fetch(`/api/makers/${encodeURIComponent(slug)}/follow`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        active: nextActive,
        ...(nextPreferences ? { preferences: nextPreferences } : {}),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      window.location.assign(`/auth2?next=${encodeURIComponent(`/makers/${slug}`)}`);
      return null;
    }
    if (!response.ok) throw new Error(data.message || "تغییر دنبال‌کردن انجام نشد.");
    return data as { active?: boolean; count?: number; preferences?: unknown };
  }

  async function handleMainAction() {
    setError("");
    if (active) {
      setPanelOpen((current) => !current);
      return;
    }

    setBusy(true);
    try {
      const data = await postFollowState(true);
      if (!data) return;
      setActive(Boolean(data.active));
      setCount(Number(data.count ?? count));
      setPreferences(normalizePreferences(data.preferences));
      setPanelOpen(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دنبال‌کردن انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  async function changePreference(key: keyof FollowPreferences, value: boolean) {
    if (savingKey) return;
    const previous = preferences;
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    setSavingKey(key);
    setError("");
    try {
      const data = await postFollowState(true, next);
      if (!data) return;
      setActive(Boolean(data.active));
      setCount(Number(data.count ?? count));
      setPreferences(normalizePreferences(data.preferences));
    } catch (cause) {
      setPreferences(previous);
      setError(cause instanceof Error ? cause.message : "تنظیم اعلان ذخیره نشد.");
    } finally {
      setSavingKey(null);
    }
  }

  async function unfollow() {
    setBusy(true);
    setError("");
    try {
      const data = await postFollowState(false);
      if (!data) return;
      setActive(false);
      setCount(Number(data.count ?? Math.max(0, count - 1)));
      setPreferences(DEFAULT_PREFERENCES);
      setPanelOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "لغو دنبال‌کردن انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-pressed={active}
        aria-expanded={active ? panelOpen : undefined}
        aria-controls={active ? `maker-follow-settings-${slug}` : undefined}
        onClick={() => void handleMainAction()}
        disabled={busy}
        className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-black transition disabled:opacity-50 ${active ? "bg-violet-700 text-white shadow-sm hover:bg-violet-800" : "border border-violet-100 bg-white text-violet-700 hover:bg-violet-50"}`}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : active ? (
          <BellRing className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Bell className="h-4 w-4" aria-hidden="true" />
        )}
        {active ? "اعلان‌های Maker" : "دنبال کردن"}
        <span className="opacity-70">{count.toLocaleString("fa-IR")}</span>
      </button>

      {active && panelOpen ? (
        <div
          id={`maker-follow-settings-${slug}`}
          className="absolute left-0 z-50 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-violet-100 bg-white p-3 text-right shadow-[0_22px_70px_rgba(76,29,149,.18)]"
        >
          <div className="px-1 pb-2">
            <p className="text-sm font-black text-slate-950">از چه چیزهایی باخبرت کنیم؟</p>
            <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">
              این انتخاب‌ها زیرمجموعه تنظیمات اعلان حساب تو هستند.
            </p>
          </div>

          <div className="space-y-1">
            {preferenceItems.map((item) => {
              const Icon = item.icon;
              const checked = preferences[item.key];
              const saving = savingKey === item.key;
              return (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-violet-50/70"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-black text-slate-800">{item.label}</span>
                    <span className="mt-0.5 block text-[10px] font-bold leading-4 text-slate-400">{item.description}</span>
                  </span>
                  <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={Boolean(savingKey)}
                      onChange={(event) => void changePreference(item.key, event.target.checked)}
                      className="peer sr-only"
                    />
                    <span className="absolute inset-0 rounded-full bg-slate-200 transition peer-checked:bg-violet-600 peer-disabled:opacity-60" />
                    <span className="absolute right-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:-translate-x-5" />
                    {saving ? <Loader2 className="absolute -left-5 h-3.5 w-3.5 animate-spin text-violet-600" aria-hidden="true" /> : null}
                  </span>
                </label>
              );
            })}
          </div>

          {error ? <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-2.5 py-2 text-[10px] font-bold text-rose-700">{error}</p> : null}

          <div className="mt-2 flex items-center justify-between border-t border-violet-50 px-1 pt-3">
            <a href="/me?view=settings" className="text-[10px] font-black text-violet-700 no-underline hover:underline">
              تنظیمات کلی اعلان‌ها
            </a>
            <button
              type="button"
              onClick={() => void unfollow()}
              disabled={busy || Boolean(savingKey)}
              className="text-[10px] font-black text-slate-400 transition hover:text-rose-600 disabled:opacity-50"
            >
              لغو دنبال‌کردن
            </button>
          </div>
        </div>
      ) : null}

      {!panelOpen && error ? (
        <p role="alert" className="absolute left-0 top-11 z-40 w-64 rounded-lg bg-rose-50 px-2.5 py-2 text-[10px] font-bold text-rose-700 shadow-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
