"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Users } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type FollowState = {
  active: boolean;
  count: number;
  isOwner: boolean;
  loggedIn: boolean;
};

export default function PersonFollowButton({ username }: { username: string }) {
  const [state, setState] = useState<FollowState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    const cancel = scheduleEffectTask(async () => {
      try {
        const response = await fetch("/api/people/" + encodeURIComponent(username) + "/follow", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("دریافت وضعیت دنبال کردن انجام نشد.");
        const payload = await response.json() as FollowState;
        if (alive) setState({
          active: Boolean(payload.active),
          count: Math.max(0, Number(payload.count) || 0),
          isOwner: Boolean(payload.isOwner),
          loggedIn: Boolean(payload.loggedIn),
        });
      } catch {
        if (alive && !controller.signal.aborted) setError("وضعیت دنبال کردن در دسترس نیست.");
      }
    });
    return () => {
      alive = false;
      cancel();
      controller.abort();
    };
  }, [username]);

  async function toggleFollow() {
    if (busy || !state || state.isOwner) return;
    if (!state.loggedIn) {
      window.location.assign("/auth2?next=" + encodeURIComponent("/people/" + username));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/people/" + encodeURIComponent(username) + "/follow", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !state.active }),
      });
      const payload = await response.json().catch(() => ({})) as {
        active?: boolean;
        count?: number;
        message?: string;
      };
      if (response.status === 401) {
        window.location.assign("/auth2?next=" + encodeURIComponent("/people/" + username));
        return;
      }
      if (!response.ok) throw new Error(payload.message || "تغییر وضعیت دنبال کردن انجام نشد.");
      setState((current) => current ? {
        ...current,
        active: Boolean(payload.active),
        count: Math.max(0, Number(payload.count ?? current.count)),
      } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  if (!state && !error) {
    return <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-bold text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />در حال بررسی…</span>;
  }
  if (!state) return <span role="status" className="text-xs font-semibold text-slate-500">{error}</span>;

  if (state.isOwner) {
    return (
      <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50 px-4 text-xs font-black text-violet-700">
        <Users className="h-4 w-4" />{state.count.toLocaleString("fa-IR")} دنبال‌کننده
      </span>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <button
        type="button"
        aria-pressed={state.active}
        disabled={busy}
        onClick={() => void toggleFollow()}
        className={state.active
          ? "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
          : "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : state.active ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {state.active ? "لغو دنبال کردن" : "دنبال کردن"}
        <span className="opacity-75">{state.count.toLocaleString("fa-IR")}</span>
      </button>
      {error ? <span role="alert" className="max-w-xs text-[11px] font-bold text-rose-700">{error}</span> : null}
    </div>
  );
}
