"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, CheckCircle2, CalendarClock, XCircle, Send } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type GrowthRow = { id: string; kind: string; status: string; workspaceId: string; productId: string | null; brief: string;
  requestedRecipients: number; deliveredRecipients: number; reservedUnits: number; scheduledStart: string | null; scheduledEnd: string | null;
  createdAt: string };
type CapacityKind = "boost" | "consultation";
type CapacityConfig = { slots: number; updatedAt: string | null };
type Data = { ok: boolean; enabled: boolean; queue: GrowthRow[]; capacities?: Record<CapacityKind, CapacityConfig>; message?: string };
const names: Record<string, string> = { boost: "بوست هفت‌روزه", linkedin: "معرفی لینکدین",
  article: "مقاله معرفی", followers: "کمپین دنبال‌کنندگان", consultation: "جلسه مشاوره" };
const field = "min-h-11 w-full rounded-xl border border-violet-200 bg-white px-3 py-2 text-xs outline-none focus:border-violet-500";
const button = "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 text-xs font-black text-violet-800 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40";

export default function GrowthAdminClient() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<Record<string, { note: string; proofUrl: string; startAt: string }>>({});
  const [capacityDraft, setCapacityDraft] = useState<Record<CapacityKind, string>>({ boost: "0", consultation: "0" });
  async function load() {
    try {
      const response = await fetch("/api/admin/plus-v2/growth", { credentials: "same-origin", cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.ok) throw Error(payload.message || "صف درخواست‌ها دریافت نشد.");
      setData(payload);
      if (payload.capacities) setCapacityDraft({ boost: String(payload.capacities.boost.slots), consultation: String(payload.capacities.consultation.slots) });
    } catch (error) { setNotice(error instanceof Error ? error.message : "خطای دریافت داده"); }
  }
  useEffect(() => scheduleEffectTask(() => load()), []);
  function edit(id: string, field: "note" | "proofUrl" | "startAt", value: string) {
    setForm(old => { const previous = old[id] ?? { note: "", proofUrl: "", startAt: "" };
      return { ...old, [id]: { ...previous, [field]: value } }; });
  }
  async function patch(row: GrowthRow, action: string) {
    if (busy) return;
    setBusy(true); setNotice("");
    const inputs = form[row.id] || { note: "", proofUrl: "", startAt: "" };
    try {
      const response = await fetch("/api/admin/plus-v2/growth", { method: "PATCH", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: row.id, action, note: inputs.note,
          proofUrl: inputs.proofUrl || null,
          startAt: inputs.startAt ? new Date(inputs.startAt).toISOString() : null }) });
      const payload = await response.json();
      if (!response.ok || !payload.ok) throw Error(payload.message || "تغییر ذخیره نشد.");
      setNotice(action === "deliver" ? `تعداد ${(payload.result?.delivered ?? 0).toLocaleString("fa-IR")} اعلان رضایت‌داده ارسال شد.` : "تغییر وضعیت با موفقیت ثبت شد.");
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "عملیات انجام نشد."); }
    finally { setBusy(false); }
  }
  async function saveCapacity(kind: CapacityKind) {
    if (busy || !data?.capacities) return;
    const slots = Number(capacityDraft[kind]);
    if (!Number.isSafeInteger(slots) || slots < 0 || slots > 100) {
      setNotice("ظرفیت باید عدد صحیح بین صفر تا ۱۰۰ باشد."); return;
    }
    setBusy(true); setNotice("");
    try {
      const response = await fetch("/api/admin/plus-v2/growth", {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "capacity", kind, slots, expectedUpdatedAt: data.capacities[kind].updatedAt }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw Error(result.message || "ثبت ظرفیت انجام نشد؛ دوباره بارگذاری کن.");
      await load();
      setNotice("ظرفیت ثبت شد. عدد صفر یعنی رزرو جدید این خدمت غیرفعال است.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "ذخیره ظرفیت ممکن نیست."); }
    finally { setBusy(false); }
  }
  return <main dir="rtl" className="mx-auto w-full max-w-6xl space-y-5 px-3 pb-16 pt-6 sm:px-6">
    <section className="rounded-[25px] border border-violet-100 bg-violet-50 p-6">
      <span className="text-xs font-black text-violet-700">رواج پلاس / عملیات رشد</span>
      <h1 className="mt-2 text-2xl font-black text-slate-950">رسیدگی به خدمات رشد و اوج</h1>
      <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">
        زمان‌بندی بوست و جلسه پس از کنترل ظرفیت انجام می‌شود. لینک رسید برای مقاله و لینکدین اجباری است.
        کمپین فقط به مخاطبان رضایت‌داده ارسال می‌شود؛ فهرست تماس نمایش داده نمی‌شود.
      </p>
      <div className="mt-4 flex flex-wrap gap-3"><button type="button" className={button} onClick={() => void load()}><RefreshCw size={16}/> تازه‌سازی</button>
        <Link href="/admin/plus-v2/discover" className={button}>مدیریت کشف</Link>
        <Link href="/admin/plus-v2/pricing" className={button}>قیمت پلن‌ها و خدمات جانبی</Link></div>
    </section>
    {notice && <p role="status" className="rounded-xl bg-violet-50 p-4 text-xs font-bold text-violet-800">{notice}</p>}
    {!data?.enabled && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-900">
      فاز ۴ هنوز در این محیط غیرفعال است؛ هیچ عملیات ارسالی انجام نمی‌شود.
    </p>}
    {data?.capacities && <section className="rounded-3xl border border-violet-100 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-black text-slate-900">ظرفیت بوست و مشاوره</h2>
      <p className="mt-2 text-xs leading-7 text-slate-600">ظرفیت هم‌زمان را بدون نیاز به تغییر کد تعیین کن. صفر یعنی توقف رزرو جدید؛ رزروهای قبلی حذف نمی‌شوند. فعال‌سازی این فاز همچنان نیازمند تأیید مستقل است.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(["boost", "consultation"] as const).map(kind => <div key={kind} className="rounded-2xl border border-violet-100 bg-violet-50 p-4">
          <label htmlFor={`growth-slot-${kind}`} className="block text-xs font-black text-slate-800">{kind === "boost" ? "جایگاه بوست ۷ روزه" : "جلسه مشاوره"} — ظرفیت هم‌زمان</label>
          <input id={`growth-slot-${kind}`} type="number" min="0" max="100" step="1" inputMode="numeric"
            className={field + " mt-2"} value={capacityDraft[kind]}
            onChange={event => setCapacityDraft(old => ({ ...old, [kind]: event.target.value }))} />
          <button type="button" className={button + " mt-3"} disabled={busy || capacityDraft[kind] === String(data.capacities![kind].slots)}
            onClick={() => void saveCapacity(kind)}>ثبت ظرفیت</button>
        </div>)}
      </div>
    </section>}
    <section className="space-y-4">
      {(data?.queue ?? []).map(row => <article key={row.id} className="rounded-[24px] border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-black text-slate-900">{names[row.kind] || row.kind}</h2>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">{row.status}</span>
        </div>
        <p className="mt-2 whitespace-pre-line text-xs font-semibold leading-7 text-slate-700">{row.brief}</p>
        <p className="mt-2 text-xs font-bold text-slate-500">فضای کاری: {row.workspaceId} | شناسه: {row.id}</p>
        {row.kind === "followers" && <p className="mt-2 text-xs font-bold text-slate-600">
          ارسال‌های ثبت‌شده: {row.deliveredRecipients.toLocaleString("fa-IR")} / {row.requestedRecipients.toLocaleString("fa-IR")}
        </p>}
        {row.scheduledStart && <p className="mt-2 text-xs font-bold text-slate-600">شروع: {new Date(row.scheduledStart).toLocaleString("fa-IR")}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(row.kind === "boost" || row.kind === "consultation") && row.status === "pending" &&
            <label className="text-xs font-bold text-slate-700">زمان پیشنهادی شروع
              <input type="datetime-local" className={field + " mt-2"} value={form[row.id]?.startAt || ""}
                onChange={e => edit(row.id, "startAt", e.target.value)} />
            </label>}
          <label className="text-xs font-bold text-slate-700">توضیح یا دلیل رد
            <textarea maxLength={1600} rows={2} className={field + " mt-2"} value={form[row.id]?.note || ""}
              onChange={e => edit(row.id, "note", e.target.value)} />
          </label>
          {["linkedin", "article"].includes(row.kind) && row.status === "approved" &&
            <label className="text-xs font-bold text-slate-700">لینک انتشار واقعی (HTTPS)
              <input type="url" className={field + " mt-2"} placeholder="https://..." value={form[row.id]?.proofUrl || ""}
                onChange={e => edit(row.id, "proofUrl", e.target.value)} />
            </label>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {row.status === "pending" && <>
            {["boost", "consultation"].includes(row.kind) ?
              <button type="button" disabled={busy || !data?.enabled || !form[row.id]?.startAt} className={button}
                onClick={() => void patch(row, "schedule")}><CalendarClock size={15}/> رزرو زمان و تأیید ظرفیت</button> :
              <button type="button" disabled={busy || !data?.enabled} className={button}
                onClick={() => void patch(row, "approve")}><CheckCircle2 size={15}/> تأیید درخواست</button>}
            <button type="button" disabled={busy || !data?.enabled || !form[row.id]?.note.trim()} className={button + " text-rose-700"}
              onClick={() => void patch(row, "reject")}><XCircle size={15}/> رد با دلیل</button>
          </>}
          {row.status === "approved" && row.kind === "followers" &&
            <button type="button" disabled={busy || !data?.enabled} className={button}
              onClick={() => void patch(row, "deliver")}><Send size={15}/> ارسال یک دسته حداکثر ۵۰ نفر</button>}
          {(row.status === "approved" || row.status === "scheduled") && row.kind !== "followers" &&
            <button type="button" disabled={busy || !data?.enabled || (["article", "linkedin"].includes(row.kind) && !form[row.id]?.proofUrl)} className={button}
              onClick={() => void patch(row, "complete")}><CheckCircle2 size={15}/> ثبت رسید انجام خدمت</button>}
        </div>
      </article>)}
      {data?.enabled && !data.queue.length && <p className="rounded-xl border border-slate-100 bg-white p-5 text-xs font-bold text-slate-500">درخواست باز وجود ندارد.</p>}
    </section>
  </main>;
}
