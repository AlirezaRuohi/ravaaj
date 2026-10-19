"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RefreshCw, UsersRound, AlertCircle } from "lucide-react";
import { RawagSelect } from "@/components/forms/RawagSelect";

type AudienceRow = {
  id: string;
  type: string;
  reactionType: string | null;
  occurredAt: string;
  transition: string;
  user: { id: string; name: string | null; username: string | null };
};
type AudienceResponse = {
  items?: AudienceRow[];
  total?: number;
  uniqueUsers?: number;
  page?: number;
  pageSize?: number;
  coverage?: unknown;
  error?: string;
};
const types = [
  { value: "all", label: "همه تعامل‌ها" },
  { value: "vote", label: "لایک / رأی" },
  { value: "support", label: "حمایت غیرمالی" },
  { value: "save", label: "ذخیره‌ها" },
  { value: "follow", label: "دنبال‌کننده‌ها" },
  { value: "reaction", label: "واکنش‌ها" },
];
const reactions = [
  { value: "all", label: "همه واکنش‌ها" },
  { value: "interesting", label: "جالب" },
  { value: "use", label: "استفاده می‌کنم" },
  { value: "want", label: "می‌خواهم" },
  { value: "later", label: "بعداً" },
  { value: "more", label: "بیشتر" },
];
const displayType = (type: string, reaction: string | null) => {
  if (type === "reaction") return reactions.find(item => item.value === reaction)?.label ?? "واکنش";
  return types.find(item => item.value === type)?.label ?? type;
};
const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
});
const PAGE_SIZE = 20;
const formatDate = (raw: string) => { const date = new Date(raw); return Number.isNaN(date.getTime()) ? "نامشخص" : dateFormat.format(date); };
const statusLabel = (state: "active" | "history", transition: string) => state === "active" ? "فعال" : transition === "removed" ? "لغوشده" : transition === "added" ? "ثبت‌شده" : transition;
const buttonStyle = "min-h-10 cursor-pointer rounded-xl border border-violet-200 bg-white px-3 text-xs font-black text-violet-700 transition-colors duration-300 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";

export function AdminProductAudience({ productId, initialType = "all" }: {
  productId: string;
  initialType?: string;
}) {
  const [state, setState] = useState<"active" | "history">("active");
  const [type, setType] = useState(initialType);
  const [reaction, setReaction] = useState("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<AudienceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setType(initialType);
      setReaction("all");
      setPage(1);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [productId, initialType]);

  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ state, page: String(page), pageSize: String(PAGE_SIZE), sort });
    if (type !== "all") params.set("type", type);
    if (reaction !== "all" && (type === "all" || type === "reaction")) params.set("reactionType", reaction);
    if (search) params.set("search", search);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const initial = window.setTimeout(() => {
      setLoading(true);
      setFailure("");
      fetch("/api/admin/products/" + encodeURIComponent(productId) + "/analytics/audience?" + params, {
        credentials: "same-origin", cache: "no-store", signal: abort.signal,
      }).then(async response => {
        const result = await response.json().catch(() => ({})) as AudienceResponse;
        if (!response.ok) {
          const descriptions: Record<number, string> = {
            401: "نشست مدیریتی پایان یافته؛ دوباره وارد حساب مدیریت شو.",
            403: "مجوز مشاهده کاربران تعامل‌کننده را نداری.",
            404: "محصول موردنظر پیدا نشد.",
            503: "گزارش تعامل‌کنندگان در تنظیمات مدیریت فعال نیست.",
          };
          throw new Error(descriptions[response.status] ?? (response.status === 400 ? "فیلتر یا بازه تاریخ معتبر نیست." : "دریافت گزارش ناموفق بود."));
        }
        if (!abort.signal.aborted) setData(result);
      }).catch(error => {
        if (!abort.signal.aborted) { setFailure(error instanceof Error ? error.message : "خطای نامشخص"); setData(null); }
      }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    }, 0);
    return () => { window.clearTimeout(initial); abort.abort(); };
  }, [productId, state, type, reaction, search, from, to, sort, page, refresh]);

  const changeState = (value: "active" | "history") => { setState(value); setPage(1); };
  const maxPage = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const clearFilters = () => { setType("all"); setReaction("all"); setQuery(""); setSearch(""); setFrom(""); setTo(""); setSort("newest"); setPage(1); };
  const filters = (
    <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <RawagSelect label="نوع تعامل" value={type} options={types} onChange={value => { setType(value); setPage(1); setReaction("all"); }} />
      <RawagSelect label="نوع واکنش" value={reaction} options={reactions} onChange={value => { setReaction(value); setPage(1); }} disabled={type !== "all" && type !== "reaction"} />
      <RawagSelect label="مرتب‌سازی" value={sort} options={[{ value: "newest", label: "جدیدترین" }, { value: "oldest", label: "قدیمی‌ترین" }]} onChange={value => { setSort(value); setPage(1); }} />
      <label className="text-xs font-bold text-slate-600">جست‌وجوی کاربر
        <input className="admin-input mt-2 w-full min-w-0" maxLength={120} value={query}
          onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="نام، نام کاربری یا شناسه" />
      </label>
      <label className="text-xs font-bold text-slate-600">از تاریخ
        <input type="date" className="admin-input mt-2 w-full min-w-0" dir="ltr" value={from} onChange={event => { setFrom(event.target.value); setPage(1); }} />
      </label>
      <label className="text-xs font-bold text-slate-600">تا تاریخ
        <input type="date" className="admin-input mt-2 w-full min-w-0" dir="ltr" value={to} onChange={event => { setTo(event.target.value); setPage(1); }} />
      </label>
      <div className="flex items-end"><button type="button" className={buttonStyle + " w-full"} onClick={clearFilters}>پاک‌کردن فیلترها</button></div>
    </div>
  );
  return <section dir="rtl" className="min-w-0 rounded-[24px] border border-violet-100 bg-white p-4 text-right shadow-sm sm:p-5">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-base font-black text-slate-900"><UsersRound size={20} className="text-violet-700"/> تعاملات و حمایت‌ها</h2>
        <p className="mt-1 text-xs leading-6 text-slate-500">فقط کاربران دارای رکورد معتبر؛ حمایت غیرمالی با پرداخت و خرید متفاوت است.</p></div>
      <button type="button" className={buttonStyle} onClick={() => setRefresh(value => value + 1)} disabled={loading}><RefreshCw size={15} className="ml-1 inline-block"/> تازه‌سازی</button>
    </div>
    <div role="tablist" aria-label="وضعیت تعامل" className="mt-4 flex flex-wrap gap-2">
      {([{ id: "active", label: "تعاملات فعال" }, { id: "history", label: "تاریخچه تغییرات" }] as const).map(tab =>
        <button key={tab.id} type="button" role="tab" aria-selected={state === tab.id} onClick={() => changeState(tab.id)}
          className={buttonStyle + (state === tab.id ? " border-violet-500 bg-violet-100 text-violet-900" : "")}>{tab.label}</button>
      )}
    </div>
    {filters}
    {failure ? <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-800">
      <p className="flex min-w-0 items-center gap-2"><AlertCircle size={16} aria-hidden="true" className="shrink-0"/>{failure}</p>
      <button type="button" className={buttonStyle} onClick={() => setRefresh(value => value + 1)} disabled={loading}>تلاش دوباره</button>
    </div> : null}
    {loading ? <p role="status" className="mt-4 rounded-xl bg-slate-50 p-5 text-xs font-bold text-slate-600">در حال دریافت فهرست کاربران…</p> : !failure ? <>
      <p aria-live="polite" className="mt-4 text-xs font-bold leading-6 text-slate-600">
        {Number(data?.total ?? 0).toLocaleString("fa-IR")} تعامل قابل بازیابی · {Number(data?.uniqueUsers ?? 0).toLocaleString("fa-IR")} کاربر یکتا
      </p>
      {(data?.items ?? []).length ? (
        <>
        <div className="mt-3 grid min-w-0 gap-2 md:hidden">
          {(data?.items ?? []).map(item => (
            <article key={"mobile:" + item.id + ":" + item.type} className="min-w-0 rounded-2xl border border-violet-100 bg-white p-3 shadow-sm">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                <Link className="min-w-0 max-w-full break-words font-black text-violet-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-violet-600" href={"/admin/users/" + encodeURIComponent(item.user.id)}>
                  {item.user.name || item.user.username || "کاربر بدون نام"}
                </Link>
                <span className="max-w-full rounded-lg bg-violet-50 px-2 py-1 text-xs font-bold text-violet-800">{displayType(item.type, item.reactionType)}</span>
              </div>
              <p dir="ltr" className="mt-1 break-all text-left text-[11px] text-slate-500">@{item.user.username || item.user.id}</p>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                <div className="min-w-0"><span className="block text-slate-500">{state === "active" ? "زمان ثبت" : "زمان تغییر"}</span><span className="mt-1 block font-bold text-slate-700">{formatDate(item.occurredAt)}</span></div>
                <div className="min-w-0"><span className="block text-slate-500">وضعیت</span><span className="mt-1 block font-bold text-slate-700">{statusLabel(state, item.transition)}</span></div>
              </div>
            </article>
          ))}
        </div>
        <div className="admin-scrollbar mt-3 hidden min-w-0 max-w-full overflow-x-auto rounded-2xl border border-slate-100 md:block">
          <table className="min-w-[650px] w-full text-right text-xs">
            <thead className="bg-violet-50 text-slate-700"><tr>
              <th className="p-3">کاربر</th><th className="p-3">نوع تعامل</th><th className="p-3">{state === "active" ? "زمان ثبت" : "زمان تغییر"}</th><th className="p-3">وضعیت</th>
            </tr></thead>
            <tbody>{(data?.items ?? []).map(item => <tr key={item.id + ":" + item.type} className="border-t border-slate-100">
              <td className="p-3"><Link className="cursor-pointer font-black text-violet-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-violet-600" href={"/admin/users/" + encodeURIComponent(item.user.id)}>{item.user.name || item.user.username || "کاربر بدون نام"}</Link>
                <div dir="ltr" className="max-w-48 truncate text-left text-[11px] text-slate-500" title={item.user.id}>@{item.user.username || item.user.id}</div></td>
              <td className="p-3 font-bold">{displayType(item.type, item.reactionType)}</td>
              <td className="p-3 tabular-nums">{formatDate(item.occurredAt)}</td>
              <td className="p-3 font-bold">{statusLabel(state, item.transition)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        </>
      ) : <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs font-bold text-slate-500">برای این فیلتر، جزئیات قابل بازیابی وجود ندارد؛ آمار تجمیعی قدیمی لزوماً دارای فهرست کاربران نیست.</p>}
      <div className="mt-4 flex items-center justify-between gap-3 text-xs font-bold">
        <button type="button" className={buttonStyle} disabled={page <= 1} onClick={() => setPage(value => value - 1)}>صفحه قبل</button>
        <span>صفحه {page.toLocaleString("fa-IR")} از {maxPage.toLocaleString("fa-IR")}</span>
        <button type="button" className={buttonStyle} disabled={page >= maxPage} onClick={() => setPage(value => value + 1)}>صفحه بعد</button>
      </div>
    </> : null}
  </section>;
}
