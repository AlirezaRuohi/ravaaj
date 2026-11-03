"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BellOff, Loader2, Search, Users } from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type FollowedPerson = {
  username: string;
  displayName: string;
  avatarRef: string | null;
  headline: string | null;
  visibility: "public" | "unlisted";
  followedAt: string;
};

export default function FollowedPeopleDashboardPanel() {
  const [items, setItems] = useState<FollowedPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [busyUsername, setBusyUsername] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/me/followed-people", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("دریافت پروفایل‌های دنبال‌شده ناموفق بود.");
      const payload = await response.json() as { items?: FollowedPerson[] };
      setItems(Array.isArray(payload.items) ? payload.items : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت اطلاعات انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(() => { void reload(); }), [reload]);

  const results = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("fa-IR");
    if (!search) return items;
    return items.filter((person) =>
      [person.displayName, person.username, person.headline ?? ""]
        .some((value) => value.toLocaleLowerCase("fa-IR").includes(search)),
    );
  }, [items, query]);

  async function unfollow(username: string) {
    if (busyUsername) return;
    setBusyUsername(username);
    try {
      const response = await fetch("/api/people/" + encodeURIComponent(username) + "/follow", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: false }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; active?: boolean };
      if (!response.ok || payload.ok !== true || payload.active !== false) {
        throw new Error(payload.message || "لغو دنبال کردن انجام نشد.");
      }
      setItems((current) => current.filter((person) => person.username !== username));
      showDashboardToast({ type: "success", title: "پروفایل از دنبال‌شده‌ها حذف شد" });
    } catch (cause) {
      showDashboardToast({
        type: "error",
        title: "لغو دنبال کردن انجام نشد",
        description: cause instanceof Error ? cause.message : "دوباره تلاش کن.",
      });
    } finally {
      setBusyUsername(null);
    }
  }

  return (
    <div dir="rtl" className="dashboard-panel-enter w-full min-w-0 space-y-5">
      <DashboardPageHeader
        eyebrow="پیگیری‌های من"
        title="پروفایل‌های دنبال‌شده"
        subtitle="افرادی که در رواج دنبال می‌کنی؛ از اینجا پروفایلشان را ببین یا دنبال کردن را لغو کن."
        icon={Users}
      />
      <section className="dashboard-card min-w-0 space-y-4 p-4 sm:p-6" aria-label="فهرست پروفایل‌های دنبال‌شده">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-900">فهرست پروفایل‌ها</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">{items.length.toLocaleString("fa-IR")} پروفایل قابل مشاهده</p>
          </div>
          <label className="flex min-h-11 min-w-0 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 sm:w-72">
            <Search className="h-4 w-4 shrink-0 text-violet-600" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جست‌وجوی نام یا نام کاربری…"
              aria-label="جست‌وجوی پروفایل‌های دنبال‌شده"
              className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-700 outline-none"
            />
          </label>
        </div>
        {error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-700">
            {error}
            <button type="button" onClick={() => void reload()} className="mr-3 min-h-11 cursor-pointer font-black underline">تلاش دوباره</button>
          </div>
        ) : null}
        {loading ? (
          <div className="flex min-h-40 items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-violet-700" />در حال دریافت پروفایل‌ها…
          </div>
        ) : results.length ? (
          <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {results.map((person) => (
              <article key={person.username} className="flex min-w-0 flex-col justify-between gap-4 rounded-[22px] border border-violet-100 bg-white p-4 shadow-sm">
                <Link href={"/people/" + encodeURIComponent(person.username)} className="flex min-w-0 items-center gap-3 no-underline">
                  <UserAvatar avatar={person.avatarRef} name={person.displayName} className="h-14 w-14 shrink-0 rounded-2xl" />
                  <span className="min-w-0">
                    <strong className="block truncate text-sm font-black text-slate-900">{person.displayName}</strong>
                    <span dir="ltr" className="mt-1 block w-fit text-xs font-bold text-violet-700">{"@" + person.username}</span>
                    {person.headline ? <span className="mt-1 block line-clamp-2 text-xs font-semibold leading-5 text-slate-500">{person.headline}</span> : null}
                    {person.visibility === "unlisted" ? <span className="mt-1 block text-[11px] font-bold text-amber-700">فقط با لینک</span> : null}
                  </span>
                </Link>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={"/people/" + encodeURIComponent(person.username)} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-violet-50 px-3 text-xs font-black text-violet-700 no-underline hover:bg-violet-100">مشاهده پروفایل</Link>
                  <button
                    type="button"
                    disabled={busyUsername !== null}
                    onClick={() => void unfollow(person.username)}
                    className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-100 bg-white px-3 text-xs font-black text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyUsername === person.username ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellOff className="h-4 w-4" />}
                    لغو دنبال کردن
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 px-4 py-10 text-center">
            <Users className="mx-auto h-8 w-8 text-violet-400" />
            <p className="mt-3 text-sm font-black text-slate-700">
              {items.length ? "پروفایلی با این جست‌وجو پیدا نشد." : "هنوز پروفایل قابل مشاهده‌ای در فهرست دنبال‌شده‌ها نداری."}
            </p>
            {!items.length ? <p className="mt-2 text-xs font-semibold leading-6 text-slate-500">از صفحه عمومی هر شخص، دکمه «دنبال کردن» را بزن تا به این فهرست اضافه شود.</p> : null}
          </div>
        )}
      </section>
    </div>
  );
}
