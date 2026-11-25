"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { scheduleAdminServiceRefresh } from "@/lib/services/schedule-admin-refresh";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import gregorian from "react-date-object/calendars/gregorian";
import persianFa from "react-date-object/locales/persian_fa";
import "react-multi-date-picker/styles/colors/purple.css";
import { CalendarDays, ClipboardList, Clock3, FileDown, RefreshCw, Save, ShieldCheck } from "lucide-react";

type Status = "new" | "reviewing" | "contacted" | "scheduled" | "completed" | "cancelled";
type ServiceRequest = {
  id: string;
  serviceName: string;
  subcategory: string | null;
  name: string;
  contact: string;
  description: string;
  status: Status;
  attachmentName: string | null;
  createdAt: string;
  preferredStartsAt: string | null;
  preferredEndsAt: string | null;
  consultationSlot: { startsAt: string; endsAt: string; localDay: string; localTime: string } | null;
};
type ConsultationSlot = {
  id: string; localDay: string; localTime: string; startsAt: string; endsAt: string;
  active: boolean; requestId: string | null;
};
const statuses: { value: Status; label: string }[] = [
  { value: "new", label: "جدید" },
  { value: "reviewing", label: "در حال بررسی" },
  { value: "contacted", label: "تماس گرفته شد" },
  { value: "scheduled", label: "مشاوره هماهنگ شد" },
  { value: "completed", label: "تکمیل شد" },
  { value: "cancelled", label: "لغوشده" },
];
const statusLabel = (value: string) => statuses.find((item) => item.value === value)?.label || value;
const formatDate = (date: string) => new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran", year: "numeric", month: "long", day: "numeric", weekday: "long",
}).format(new Date(date + "T12:00:00Z"));
const formatInstant = (value: string) => new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
}).format(new Date(value));

async function readJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", credentials: "include", ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "انجام درخواست ناموفق بود.");
  return data;
}

export function ServiceManagementClient() {
  const [tab, setTab] = useState<"requests" | "slots">("requests");
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [slots, setSlots] = useState<ConsultationSlot[]>([]);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [day, setDay] = useState("");
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("12:00");
  const [duration, setDuration] = useState(30);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
      const [requestsData, slotsData] = await Promise.all([
        readJson("/api/admin/services?" + params.toString(), { signal }),
        readJson("/api/admin/services/slots", { signal }),
      ]);
      if (signal?.aborted) return;
      setRequests(requestsData.requests || []);
      setSlots(slotsData.slots || []);
    } catch (cause) {
      if (!signal?.aborted) setError(cause instanceof Error ? cause.message : "دریافت داده‌ها انجام نشد.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [status, debouncedSearch]);

  useEffect(() => scheduleAdminServiceRefresh(refresh), [refresh]);

  async function changeRequest(id: string, next: Status) {
    setBusy(true); setError(""); setSuccess("");
    try {
      await readJson("/api/admin/services", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: next }),
      });
      setSuccess("وضعیت درخواست به‌روزرسانی شد.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تغییر وضعیت انجام نشد.");
    } finally { setBusy(false); }
  }

  async function addSlots(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setSuccess("");
    try {
      const result = await readJson("/api/admin/services/slots", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, from, to, duration }),
      });
      setSuccess(String(result.created || 0) + " بازه جدید ثبت شد.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ثبت زمان‌ها انجام نشد.");
    } finally { setBusy(false); }
  }

  async function toggleSlot(id: string, active: boolean) {
    setBusy(true); setError(""); setSuccess("");
    try {
      await readJson("/api/admin/services/slots", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active }),
      });
      setSuccess("وضعیت زمان مشاوره ذخیره شد.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تغییر زمان انجام نشد.");
    } finally { setBusy(false); }
  }

  const manualSlots = slots.filter((slot) => !slot.id.startsWith("auto-"));
  const field = "w-full rounded-xl border border-violet-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-violet-500";
  return (
    <main dir="rtl" className="mx-auto max-w-[1350px] space-y-6 px-3 py-6 text-right text-slate-900 md:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">خدمات رواج</h1>
          <p className="mt-2 text-sm leading-7 text-slate-600">مدیریت درخواست‌های مشتریان و بازه‌های قابل انتخاب برای تماس و مشاوره</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-semibold text-violet-800">
          <RefreshCw size={16} /> تازه‌سازی
        </button>
      </header>
      <nav aria-label="زیربخش‌های خدمات" className="flex gap-2 rounded-2xl bg-violet-50 p-2">
        <button type="button" onClick={() => setTab("requests")} aria-current={tab === "requests" ? "page" : undefined}
          className={tab === "requests" ? "flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-violet-800 shadow-sm" : "flex items-center gap-2 rounded-xl px-5 py-3 text-sm text-slate-600"}>
          <ClipboardList size={18} /> درخواست‌ها
        </button>
        <button type="button" onClick={() => setTab("slots")} aria-current={tab === "slots" ? "page" : undefined}
          className={tab === "slots" ? "flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-violet-800 shadow-sm" : "flex items-center gap-2 rounded-xl px-5 py-3 text-sm text-slate-600"}>
          <CalendarDays size={18} /> زمان‌های مشاوره
        </button>
      </nav>
      {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p> : null}
      {success ? <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{success}</p> : null}
      {tab === "requests" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input value={search} onChange={(event) => setSearch(event.target.value)} className={field + " max-w-md"} placeholder="جست‌وجو نام، راه ارتباطی یا شناسه درخواست" aria-label="جست‌وجو درخواست‌ها" />
            <select value={status} onChange={(event) => setStatus(event.target.value)} className={field + " max-w-48"} aria-label="فیلتر وضعیت">
              <option value="all">تمام وضعیت‌ها</option>
              {statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
          <div className="text-xs text-slate-500">{loading ? "در حال بارگذاری..." : requests.length + " درخواست (حداکثر ۱۰۰ نتیجه اخیر)"}</div>
          {requests.map((item) => (
            <article key={item.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">{item.serviceName}{item.subcategory ? " / " + item.subcategory : ""}</h2>
                  <p className="mt-1 text-xs text-slate-500" dir="ltr">{item.id}</p>
                  <p className="mt-2 text-xs text-slate-500">ثبت: {formatInstant(item.createdAt)}</p>
                </div>
                <select value={item.status} onChange={(event) => void changeRequest(item.id, event.target.value as Status)}
                  disabled={busy || item.status === "cancelled"} className={field + " max-w-56"} aria-label={"وضعیت درخواست " + item.id}>
                  {statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div><span className="text-slate-500">نام مشتری: </span><strong>{item.name}</strong></div>
                <div><span className="text-slate-500">راه ارتباطی: </span><strong dir="auto">{item.contact}</strong></div>
              </div>
              <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-7">{item.description}</p>
              {item.preferredStartsAt ? (
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700">
                  <Clock3 size={16} /> زمان درخواستی: {formatInstant(item.preferredStartsAt)} (ایران)
                </p>
              ) : <p className="text-xs text-slate-500">زمان مشخص نشده؛ نیازمند هماهنگی تلفنی</p>}
              {item.attachmentName ? (
                <a href={"/api/admin/services/files/" + encodeURIComponent(item.id)}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-200 px-4 py-2 text-sm font-semibold text-violet-700">
                  <FileDown size={16} /> دریافت امن: {item.attachmentName}
                </a>
              ) : null}
            </article>
          ))}
          {!loading && requests.length === 0 ? <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">درخواستی با این فیلتر پیدا نشد.</p> : null}
        </section>
      ) : (
        <section className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-violet-100 bg-violet-50 p-4 text-sm leading-7 text-violet-900">
            <ShieldCheck className="mt-1 shrink-0" size={21} />
            تا زمانی که برای ۹۰ روز آینده بازه‌ای تعریف نکرده باشید، تمام روزها و ساعت‌ها در بازه‌های ۳۰ دقیقه‌ای به‌صورت پیش‌فرض قابل انتخاب‌اند (با حداقل ۲ ساعت فاصله از زمان فعلی). به محض تعریف بازه دستی، فقط زمان‌های فعال تعیین‌شده توسط شما نمایش داده می‌شوند. زمان رزروشده دوباره قابل رزرو نیست. منطقه زمانی: تهران.
          </div>
          <form onSubmit={addSlots} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-4">
            <label className="space-y-2 text-xs font-semibold text-slate-700">
              <span>تاریخ شمسی</span>
              <DatePicker calendar={persian} locale={persianFa} format="YYYY/MM/DD" calendarPosition="bottom-right"
                value={day ? new DateObject({ date: new Date(day + "T12:00:00"), calendar: gregorian }).convert(persian, persianFa) : null}
                onChange={(value) => {
                  const item = Array.isArray(value) ? value[0] : value;
                  setDay(item ? new DateObject(item).convert(gregorian).format("YYYY-MM-DD") : "");
                }}
                inputClass={field}
                placeholder="انتخاب روز" />
            </label>
            <label className="space-y-2 text-xs font-semibold text-slate-700"><span>از ساعت</span><input className={field} type="time" value={from} onChange={(e) => setFrom(e.target.value)} required /></label>
            <label className="space-y-2 text-xs font-semibold text-slate-700"><span>تا ساعت</span><input className={field} type="time" value={to} onChange={(e) => setTo(e.target.value)} required /></label>
            <label className="space-y-2 text-xs font-semibold text-slate-700">
              <span>مدت هر تماس</span>
              <select className={field} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {[15, 30, 45, 60, 90].map((minutes) => <option key={minutes} value={minutes}>{minutes} دقیقه</option>)}
              </select>
            </label>
            <button disabled={busy || !day} type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50 md:col-span-4">
              <Save size={17} /> افزودن زمان‌های آزاد
            </button>
          </form>
          <h2 className="text-base font-bold">بازه‌های دستی تعریف‌شده ({manualSlots.length})</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {manualSlots.map((slot) => (
              <div key={slot.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div>
                  <p className="text-sm font-semibold">{formatDate(slot.localDay)}، ساعت {slot.localTime}</p>
                  <p className="mt-1 text-xs text-slate-500">{slot.requestId ? "رزروشده" : slot.active ? "آزاد و قابل انتخاب" : "غیرفعال"}</p>
                </div>
                <button disabled={busy || Boolean(slot.requestId)} type="button" onClick={() => void toggleSlot(slot.id, !slot.active)}
                  className="rounded-lg border border-violet-200 px-3 py-2 text-xs font-semibold text-violet-700 disabled:cursor-not-allowed disabled:opacity-40">
                  {slot.active ? "غیرفعال‌کردن" : "فعال‌کردن"}
                </button>
              </div>
            ))}
            {!loading && manualSlots.length === 0 ? <p className="rounded-xl bg-slate-50 p-6 text-sm text-slate-500">هنوز بازه دستی تعریف نشده؛ زمان‌های پیش‌فرض به‌صورت خودکار در اختیار کاربران هستند.</p> : null}
          </div>
        </section>
      )}
    </main>
  );
}
