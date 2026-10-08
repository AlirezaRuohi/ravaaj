"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  ChevronDown,
  Heart,
  Info,
  Loader2,
  Megaphone,
  MessageCircle,
  Pencil,
  Rocket,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { discussionAnchorId, readDiscussionDeepLinkId, scrollToDiscussionDeepLink } from "@/lib/discussion-deep-link";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toPersianDigits(value: number | string) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function SectionCard({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("section-card rounded-[1.5rem] border border-violet-100 bg-white shadow-sm md:rounded-[2rem]", className)} {...props}>{children}</div>;
}

type FaqEntry = { id: string; q: string; a: string };

type RoadmapStageItem = { id: string; title: string; description: string; status: "done" | "active" | "planned"; sortOrder?: number };

export function RoadmapSection({ slug, isOwner }: { slug?: string; isOwner?: boolean }) {
  const [stages, setStages] = useState<RoadmapStageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<RoadmapStageItem["status"]>("active");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, { credentials: "include" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as { roadmap?: unknown[]; message?: string; error?: string; ok?: boolean };
        if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "دریافت مسیر ساخت انجام نشد.");
        return payload;
      })
      .then((d) => { if (active) { setStages(Array.isArray(d.roadmap) ? d.roadmap as RoadmapStageItem[] : []); setLoading(false); } })
      .catch((cause) => { if (active) { setLoadError(cause instanceof Error ? cause.message : "دریافت مسیر ساخت انجام نشد."); setLoading(false); } });
    return () => { active = false; };
  }, [slug, reloadVersion]);

  const statusMeta: Record<RoadmapStageItem["status"], { label: string; classes: string; dot: string }> = {
    done: { label: "تکمیل شده", classes: "bg-emerald-50 text-emerald-700 border-emerald-100", dot: "bg-emerald-500" },
    active: { label: "در حال انجام", classes: "bg-violet-50 text-violet-700 border-violet-100", dot: "bg-violet-600" },
    planned: { label: "در برنامه", classes: "bg-slate-50 text-slate-500 border-slate-100", dot: "bg-slate-300" },
  };

  const completed = stages.filter((s) => s.status === "done").length;
  const progressPercent = stages.length ? Math.round((completed / stages.length) * 100) : 0;
  const resetForm = () => { setEditingId(null); setTitle(""); setDescription(""); setStatus("active"); };
  const beginEdit = (stage: RoadmapStageItem) => { setEditingId(stage.id); setTitle(stage.title); setDescription(stage.description); setStatus(stage.status); setError(""); };

  const save = async () => {
    if (!slug || !title.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ kind: "roadmap", ...(editingId ? { id: editingId } : {}), title: title.trim(), description: description.trim(), status }),
      });
      if (response.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`; return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.item) throw new Error(payload.error || "ذخیره مرحله انجام نشد.");
      setStages((current) => {
        const normalized = current.map((item) => status === "active" && item.id !== payload.item.id && item.status === "active" ? { ...item, status: "planned" as const } : item);
        return editingId ? normalized.map((item) => item.id === editingId ? payload.item : item) : [...normalized, payload.item];
      });
save
    } finally { setBusy(false); }
  };

  const remove = async (stage: RoadmapStageItem) => {
    if (!slug || busy || !window.confirm("این مرحله حذف شود؟")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "roadmap", id: stage.id }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "حذف مرحله انجام نشد.");
      setStages((current) => current.filter((item) => item.id !== stage.id));
      if (editingId === stage.id) resetForm();
      showDashboardToast({ type: "success", title: "مرحله حذف شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "حذف مرحله انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "حذف مرحله ناموفق بود", description: reason });
    } finally { setBusy(false); }
  };

  const move = async (index: number, direction: -1 | 1) => {
    if (!slug || busy) return;
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    const next = [...stages];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "roadmap", ids: next.map((item) => item.id) }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "ذخیره ترتیب مراحل انجام نشد.");
      setStages(next);
      showDashboardToast({ type: "success", title: "ترتیب مراحل ذخیره شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ذخیره ترتیب مراحل انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "ذخیره ترتیب مراحل ناموفق بود", description: reason });
    } finally { setBusy(false); }
  };

  return (
    <SectionCard id="roadmap" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-3xl text-right">
          <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700"><Rocket className="h-4 w-4" /> مسیر ساخت</span>
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">نقشهٔ راه این همراهی</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">مراحل واقعی ساخت که سازنده ثبت کرده است.</p>
        </div>
        {stages.length > 0 ? <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-violet-700 ring-1 ring-violet-100"><TrendingUp className="h-4 w-4" /> {new Intl.NumberFormat("fa-IR").format(progressPercent)}٪ تکمیل</span> : null}
      </div>

      {isOwner ? (
        <div className="mb-6 rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-black text-violet-700"><Rocket className="h-4 w-4" /> {editingId ? "ویرایش مرحله" : "افزودن مرحله"}</p>
            {editingId ? <button type="button" onClick={resetForm} className="rounded-xl bg-white px-3 py-1.5 text-xs font-black text-slate-500 ring-1 ring-violet-100">انصراف</button> : null}
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان مرحله" className="h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-black text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
            <select value={status} onChange={(e) => setStatus(e.target.value as RoadmapStageItem["status"])} className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-sm font-black text-slate-700 outline-none focus:border-violet-300">
              <option value="done">تکمیل شده</option><option value="active">در حال انجام</option><option value="planned">در برنامه</option>
            </select>
          </div>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="توضیح کوتاه (اختیاری)" className="mt-2 min-h-16 w-full resize-none rounded-2xl border border-violet-100 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
          {error ? <p className="mt-2 text-xs font-black text-rose-600">{error}</p> : null}
          <div className="mt-2 flex justify-end"><button type="button" onClick={save} disabled={busy || !title.trim()} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? <Pencil className="h-4 w-4" /> : <Rocket className="h-4 w-4" />} {editingId ? "ذخیره تغییرات" : "افزودن مرحله"}</button></div>
        </div>
      ) : null}

      {loading ? <p className="py-8 text-center text-sm font-bold text-slate-400">در حال بارگذاری مسیر ساخت…</p> : loadError ? <div role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-sm font-bold text-rose-700">{loadError}</p><button type="button" onClick={() => { setLoading(true); setLoadError(""); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div> : stages.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 px-4 py-12 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-violet-500 shadow-sm"><Rocket className="h-7 w-7" /></span><p className="mt-4 text-base font-black text-slate-800">هنوز مسیر ساختی تعریف نشده</p><p className="mt-2 text-sm font-bold text-slate-500">{isOwner ? "اولین مرحله را اضافه کن." : "سازنده هنوز نقشهٔ راهی منتشر نکرده است."}</p></div>
      ) : (
        <div className="space-y-3">
          {stages.map((stage, index) => {
            const meta = statusMeta[stage.status];
            return <article key={stage.id} className="group relative flex items-start gap-3 rounded-2xl border border-violet-100 bg-white p-4 text-right">
              <span className={cn("mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-2xl border", meta.classes)}><span className={cn("h-2.5 w-2.5 rounded-full", meta.dot)} /></span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-base font-black text-slate-950">{stage.title}</h3><span className={cn("rounded-full border px-2.5 py-0.5 text-[10px] font-black", meta.classes)}>{meta.label}</span></div>{stage.description ? <p className="mt-1 text-sm leading-7 text-slate-600">{stage.description}</p> : null}</div>
              {isOwner ? <div className="flex shrink-0 items-center gap-1">
                <button type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label="انتقال به بالا" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" disabled={busy || index === stages.length - 1} onClick={() => move(index, 1)} aria-label="انتقال به پایین" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                <button type="button" disabled={busy} onClick={() => beginEdit(stage)} aria-label="ویرایش" className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700"><Pencil className="h-4 w-4" /></button>
                <button type="button" disabled={busy} onClick={() => remove(stage)} aria-label="حذف" className="grid h-8 w-8 place-items-center rounded-full text-slate-300 hover:bg-rose-50 hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
              </div> : null}
            </article>;
          })}
        </div>
      )}
    </SectionCard>
  );
}
type LiveUpdate = { id: string; title: string; body: string; timeAgo: string; createdAt: string; sortOrder: number };

export function UpdatesSection({ slug, isOwner }: { slug?: string; isOwner?: boolean }) {
  const [items, setItems] = useState<LiveUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/hamrahi/${encodeURIComponent(slug)}/updates`, { credentials: "include" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as { updates?: unknown[]; message?: string; error?: string; ok?: boolean };
        if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "دریافت آپدیت‌ها انجام نشد.");
        return payload;
      })
      .then((d) => { if (active) { setItems(Array.isArray(d.updates) ? d.updates as LiveUpdate[] : []); setLoading(false); } })
      .catch((cause) => { if (active) { setLoadError(cause instanceof Error ? cause.message : "دریافت آپدیت‌ها انجام نشد."); setLoading(false); } });
    return () => { active = false; };
  }, [slug, reloadVersion]);

  const resetForm = () => { setEditingId(null); setTitle(""); setBody(""); };
  const beginEdit = (item: LiveUpdate) => { setEditingId(item.id); setTitle(item.title); setBody(item.body); setError(""); };

  const save = async () => {
    if (!slug || !title.trim() || !body.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/updates`, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...(editingId ? { id: editingId } : {}), title: title.trim(), body: body.trim() }),
      });
      if (response.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`; return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.update) throw new Error(payload.error || "ذخیره آپدیت انجام نشد.");
      const saved = payload.update as LiveUpdate;
      setItems((current) => editingId ? current.map((item) => item.id === editingId ? { ...item, ...saved, timeAgo: item.timeAgo } : item) : [saved, ...current]);
save
    } finally { setBusy(false); }
  };

  const remove = async (item: LiveUpdate) => {
    if (!slug || busy || !window.confirm("این آپدیت حذف شود؟")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/updates`, {
        method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ id: item.id }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "حذف آپدیت انجام نشد.");
      setItems((current) => current.filter((item) => item.id !== item.id));
      if (editingId === item.id) resetForm();
      showDashboardToast({ type: "success", title: "آپدیت حذف شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "حذف آپدیت انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "حذف آپدیت ناموفق بود", description: reason });
    } finally { setBusy(false); }
  };

  const move = async (index: number, direction: -1 | 1) => {
    if (!slug || busy) return;
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/updates`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ ids: next.map((item) => item.id) }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "ذخیره ترتیب آپدیت‌ها انجام نشد.");
      setItems(next);
      showDashboardToast({ type: "success", title: "ترتیب آپدیت‌ها ذخیره شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ذخیره ترتیب آپدیت‌ها انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "ذخیره ترتیب آپدیت‌ها ناموفق بود", description: reason });
    } finally { setBusy(false); }
  };

  const visibleItems = showAll ? items : items.slice(0, 4);

  return (
    <SectionCard id="updates" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-3xl text-right"><span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700"><Bell className="h-4 w-4" /> گزارش زندهٔ سازنده</span><h2 className="text-2xl font-black text-slate-950 md:text-3xl">آخرین آپدیت‌ها</h2><p className="mt-2 text-sm leading-7 text-slate-500">گزارش‌های واقعی سازنده از پیشرفت و تغییرات مسیر ساخت.</p></div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-violet-700 ring-1 ring-violet-100"><TrendingUp className="h-4 w-4" /> {new Intl.NumberFormat("fa-IR").format(items.length)} گزارش</span>
      </div>

      {isOwner ? <div className="mb-6 rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
        <div className="mb-3 flex items-center justify-between gap-3"><p className="flex items-center gap-2 text-sm font-black text-violet-700"><Megaphone className="h-4 w-4" /> {editingId ? "ویرایش آپدیت" : "ثبت آپدیت جدید"}</p>{editingId ? <button type="button" onClick={resetForm} className="rounded-xl bg-white px-3 py-1.5 text-xs font-black text-slate-500 ring-1 ring-violet-100">انصراف</button> : null}</div>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان آپدیت" className="mb-2 h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-black text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="شرح پیشرفت یا تغییر" className="min-h-20 w-full resize-none rounded-2xl border border-violet-100 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
        {error ? <p className="mt-2 text-xs font-black text-rose-600">{error}</p> : null}
        <div className="mt-2 flex justify-end"><button type="button" onClick={save} disabled={busy || !title.trim() || !body.trim()} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? <Pencil className="h-4 w-4" /> : <Bell className="h-4 w-4" />} {editingId ? "ذخیره تغییرات" : "انتشار آپدیت"}</button></div>
      </div> : null}

      {loading ? <p className="py-8 text-center text-sm font-bold text-slate-400">در حال بارگذاری آپدیت‌ها…</p> : loadError ? <div role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-sm font-bold text-rose-700">{loadError}</p><button type="button" onClick={() => { setLoading(true); setLoadError(""); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div> : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 px-4 py-12 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-violet-500 shadow-sm"><Bell className="h-7 w-7" /></span><p className="mt-4 text-base font-black text-slate-800">هنوز آپدیتی ثبت نشده</p><p className="mt-2 text-sm font-bold text-slate-500">{isOwner ? "اولین گزارش پیشرفت را بنویس." : "سازنده هنوز گزارشی منتشر نکرده است."}</p></div>
      ) : <div className="space-y-3">
        {visibleItems.map((item, index) => <article key={item.id} className={cn("rounded-3xl border p-4 text-right sm:p-5", index === 0 ? "border-violet-200 bg-violet-700 text-white" : "border-violet-100 bg-white")}>
          <div className="flex items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className={cn("text-lg font-black", index === 0 ? "text-white" : "text-slate-950")}>{item.title}</h3>{index === 0 ? <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black">آخرین آپدیت</span> : null}</div><p className={cn("mt-2 whitespace-pre-line text-sm leading-8", index === 0 ? "text-white/80" : "text-slate-600")}>{item.body}</p><p className={cn("mt-3 text-xs font-bold", index === 0 ? "text-white/60" : "text-slate-400")}>{item.timeAgo}</p></div>
          {isOwner ? <div className="flex shrink-0 items-center gap-1"><button type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} className={cn("grid h-8 w-8 place-items-center rounded-full disabled:opacity-25", index === 0 ? "text-white/70 hover:bg-white/10" : "text-slate-400 hover:bg-violet-50 hover:text-violet-700")}><ArrowUp className="h-4 w-4" /></button><button type="button" disabled={busy || index === items.length - 1} onClick={() => move(index, 1)} className={cn("grid h-8 w-8 place-items-center rounded-full disabled:opacity-25", index === 0 ? "text-white/70 hover:bg-white/10" : "text-slate-400 hover:bg-violet-50 hover:text-violet-700")}><ArrowDown className="h-4 w-4" /></button><button type="button" disabled={busy} onClick={() => beginEdit(item)} className={cn("grid h-8 w-8 place-items-center rounded-full", index === 0 ? "text-white/70 hover:bg-white/10" : "text-slate-400 hover:bg-violet-50 hover:text-violet-700")}><Pencil className="h-4 w-4" /></button><button type="button" disabled={busy} onClick={() => remove(item)} className={cn("grid h-8 w-8 place-items-center rounded-full", index === 0 ? "text-white/70 hover:bg-rose-500/30" : "text-slate-400 hover:bg-rose-50 hover:text-rose-600")}><Trash2 className="h-4 w-4" /></button></div> : null}</div>
        </article>)}
        {items.length > 4 ? <div className="text-center"><button type="button" onClick={() => setShowAll((value) => !value)} className="inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 hover:bg-violet-100">{showAll ? "نمایش کمتر" : "مشاهده همه آپدیت‌ها"}<ChevronDown className={cn("h-4 w-4 transition", showAll && "rotate-180")} /></button></div> : null}
      </div>}
    </SectionCard>
  );
}
export function QuestionsSection({ slug, isOwner, fundingModel, refundPolicy, showFaqContent = true }: { slug?: string; isOwner?: boolean; fundingModel?: string; refundPolicy?: string; showFaqContent?: boolean }) {
  const [items, setItems] = useState<FaqEntry[]>([]);
  const [loading, setLoading] = useState(showFaqContent);
  const [openId, setOpenId] = useState<string>("");
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!showFaqContent || !slug) return;
    let active = true;
    fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, { credentials: "include" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({})) as { faq?: unknown[]; message?: string; error?: string; ok?: boolean };
        if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "دریافت پرسش‌ها انجام نشد.");
        return payload;
      })
      .then((d) => { if (active) { setItems(Array.isArray(d.faq) ? d.faq as FaqEntry[] : []); setLoading(false); } })
      .catch((cause) => { if (active) { setLoadError(cause instanceof Error ? cause.message : "دریافت پرسش‌ها انجام نشد."); setLoading(false); } });
    return () => { active = false; };
  }, [showFaqContent, slug, reloadVersion]);

  const resetForm = () => { setEditingId(null); setQ(""); setA(""); };
  const beginEdit = (item: FaqEntry) => { setEditingId(item.id); setQ(item.q); setA(item.a); setOpenId(item.id); setError(""); };

  const save = async () => {
    if (!slug || !q.trim() || !a.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "faq", ...(editingId ? { id: editingId } : {}), q: q.trim(), a: a.trim() }),
      });
      if (response.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`; return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.item) throw new Error(payload.error || "ذخیره پرسش انجام نشد.");
      setItems((current) => editingId ? current.map((item) => item.id === editingId ? payload.item : item) : [...current, payload.item]);
      setOpenId(payload.item.id);
save
    } finally { setBusy(false); }
  };

  const remove = async (item: FaqEntry) => {
    if (!slug || busy || !window.confirm("این پرسش حذف شود؟")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "faq", id: item.id }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "حذف پرسش انجام نشد.");
      setItems((current) => current.filter((item) => item.id !== item.id));
      if (editingId === item.id) resetForm();
      showDashboardToast({ type: "success", title: "پرسش حذف شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "حذف پرسش انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "حذف پرسش ناموفق بود", description: reason });
    } finally { setBusy(false); }
  };

  const move = async (index: number, direction: -1 | 1) => {
    if (!slug || busy) return;
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/content`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ kind: "faq", ids: next.map((item) => item.id) }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "ذخیره ترتیب پرسش‌ها انجام نشد.");
      setItems(next);
      showDashboardToast({ type: "success", title: "ترتیب پرسش‌ها ذخیره شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ذخیره ترتیب پرسش‌ها انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "ذخیره ترتیب پرسش‌ها ناموفق بود", description: reason });
    } finally { setBusy(false); }
  };

  return (
    <SectionCard id="faq" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-6 text-right">{showFaqContent ? <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700"><Info className="h-4 w-4" /> پرسش‌های متداول</span> : null}<h2 className="text-2xl font-black text-slate-950 md:text-3xl">قبل از همراهی بدان</h2>{showFaqContent ? <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-500">پاسخ سازنده به پرسش‌های مهم درباره این همراهی.</p> : null}</div>

      {(fundingModel || refundPolicy) ? <div className="mb-4 rounded-3xl border border-emerald-100 bg-emerald-50/60 p-4 text-right"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-emerald-700"><ShieldCheck className="h-5 w-5" /></span><div><p className="text-sm font-black text-slate-950">شرایط مالی این همراهی</p>{fundingModel ? <p className="mt-1 text-xs font-black text-emerald-700">مدل تأمین مالی: {fundingModel}</p> : null}{refundPolicy ? <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{refundPolicy}</p> : null}</div></div></div> : null}

      {showFaqContent && isOwner ? <div className="mb-5 rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
        <div className="mb-3 flex items-center justify-between gap-3"><p className="flex items-center gap-2 text-sm font-black text-violet-700"><Info className="h-4 w-4" /> {editingId ? "ویرایش پرسش و پاسخ" : "افزودن پرسش و پاسخ"}</p>{editingId ? <button type="button" onClick={resetForm} className="rounded-xl bg-white px-3 py-1.5 text-xs font-black text-slate-500 ring-1 ring-violet-100">انصراف</button> : null}</div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="پرسش" className="mb-2 h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-sm font-black text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
        <textarea value={a} onChange={(e) => setA(e.target.value)} placeholder="پاسخ" className="min-h-16 w-full resize-none rounded-2xl border border-violet-100 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
        {error ? <p className="mt-2 text-xs font-black text-rose-600">{error}</p> : null}
        <div className="mt-2 flex justify-end"><button type="button" onClick={save} disabled={busy || !q.trim() || !a.trim()} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editingId ? <Pencil className="h-4 w-4" /> : <Info className="h-4 w-4" />} {editingId ? "ذخیره تغییرات" : "افزودن"}</button></div>
      </div> : null}

      {showFaqContent ? (loading ? <p className="py-8 text-center text-sm font-bold text-slate-400">در حال بارگذاری…</p> : loadError ? <div role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-sm font-bold text-rose-700">{loadError}</p><button type="button" onClick={() => { setLoading(true); setLoadError(""); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div> : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 px-4 py-10 text-center"><p className="text-base font-black text-slate-800">هنوز پرسشی ثبت نشده</p><p className="mt-2 text-sm font-bold text-slate-500">{isOwner ? "اولین پرسش و پاسخ را اضافه کن." : "می‌توانی پرسشت را در تب گفت‌وگوها بپرسی."}</p></div>
      ) : <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white"><div className="divide-y divide-violet-50">{items.map((item, index) => {
        const open = item.id === openId;
        return <article key={item.id} className="faq-card relative bg-white text-right transition hover:bg-violet-50/25">
          <div className="flex items-start gap-2 px-4 py-4"><button type="button" onClick={() => setOpenId(open ? "" : item.id)} className="flex min-w-0 flex-1 items-start justify-between gap-4 text-right"><h3 className="text-sm font-black leading-7 text-slate-950">{item.q}</h3><ChevronDown className={cn("mt-1 h-5 w-5 shrink-0 text-slate-400 transition", open && "rotate-180 text-violet-700")} /></button>
          {isOwner ? <div className="flex shrink-0 items-center gap-1"><button type="button" disabled={index === 0} onClick={() => move(index, -1)} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button><button type="button" disabled={index === items.length - 1} onClick={() => move(index, 1)} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button><button type="button" onClick={() => beginEdit(item)} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-violet-50 hover:text-violet-700"><Pencil className="h-4 w-4" /></button><button type="button" onClick={() => remove(item)} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></div> : null}</div>
          {open ? <div className="faq-answer mx-3 mb-3 rounded-2xl bg-violet-50/60 p-3 sm:mx-4 sm:mb-4 sm:p-4"><p className="whitespace-pre-line text-sm leading-8 text-slate-600">{item.a}</p></div> : null}
        </article>;
      })}</div></div>) : null}
    </SectionCard>
  );
}

type CampaignDiscussionReply = { id: string; user: string; avatar?: string | null; plusBadge?: boolean; role: string; text: string; time: string };
type CampaignDiscussionItem = {
  id: string;
  user: string;
  avatar?: string | null;
  plusBadge?: boolean;
  role: string;
  question: string;
  tags: string[];
  likes: number;
  likedByMe: boolean;
  isMine: boolean;
  time: string;
  replies: CampaignDiscussionReply[];
  replyCount: number;
  hasMoreReplies: boolean;
};

const CAMPAIGN_DISCUSSION_TAGS = ["سوال", "تجربه مشابه", "پیشنهاد", "نگرانی"];

export function CampaignDiscussions({ slug, isOwner = false, initialClosed = false }: { slug: string; isOwner?: boolean; initialClosed?: boolean }) {
  const [items, setItems] = useState<CampaignDiscussionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [tag, setTag] = useState(CAMPAIGN_DISCUSSION_TAGS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [busy, setBusy] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [discussionBusyId, setDiscussionBusyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [closed, setClosed] = useState(initialClosed);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusy, setReplyBusy] = useState<Record<string, boolean>>({});
  const [replyCursors, setReplyCursors] = useState<Record<string, string | null>>({});
  const [replyFullLoaded, setReplyFullLoaded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    const deepLinkId = readDiscussionDeepLinkId();
    const cancelHighlightUpdate = scheduleEffectTask(() => setHighlightId(deepLinkId));

    const loadInitialDiscussions = async () => {
      try {
        const pageLimit = deepLinkId ? 50 : 20;
        let cursor: string | null = null;
        let pagesChecked = 0;
        let collected: CampaignDiscussionItem[] = [];

        do {
          const query = new URLSearchParams({ limit: String(pageLimit) });
          if (cursor) query.set("cursor", cursor);
          const response = await fetch(
            `/api/hamrahi/${encodeURIComponent(slug)}/discussions?${query.toString()}`,
            { credentials: "include" },
          );
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(payload.error || "دریافت گفت‌وگوها انجام نشد.");

          const incoming = Array.isArray(payload.discussions)
            ? payload.discussions as CampaignDiscussionItem[]
            : [];
          collected = [
            ...collected,
            ...incoming.filter((row) => !collected.some((item) => item.id === row.id)),
          ];
          cursor = typeof payload.nextCursor === "string" ? payload.nextCursor : null;
          pagesChecked += 1;
        } while (
          active
          && deepLinkId
          && !collected.some((discussion) => discussion.id === deepLinkId)
          && cursor
          && pagesChecked < 8
        );

        if (!active) return;
        setItems(collected);
        setNextCursor(cursor);
        setLoading(false);
      } catch (cause) {
        if (!active) return;
        setLoadError(cause instanceof Error ? cause.message : "دریافت گفت‌وگوها انجام نشد.");
        setLoading(false);
      }
    };

    const cancelInitialLoad = scheduleEffectTask(loadInitialDiscussions);
    return () => {
      active = false;
      cancelHighlightUpdate();
      cancelInitialLoad();
    };
  }, [slug, reloadVersion]);

  const hasHighlightedDiscussion = Boolean(
    highlightId && items.some((discussion) => discussion.id === highlightId),
  );

  useEffect(() => {
    if (!highlightId || loading || !hasHighlightedDiscussion) return;
    return scrollToDiscussionDeepLink(highlightId);
  }, [hasHighlightedDiscussion, highlightId, loading]);

  const loadMoreDiscussions = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions?limit=20&cursor=${encodeURIComponent(nextCursor)}`, { credentials: "include" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "دریافت گفت‌وگوهای بیشتر انجام نشد.");
      const incoming = Array.isArray(payload.discussions) ? payload.discussions as CampaignDiscussionItem[] : [];
      setItems((current) => [...current, ...incoming.filter((row) => !current.some((item) => item.id === row.id))]);
      setNextCursor(payload.nextCursor ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت گفت‌وگوهای بیشتر انجام نشد.");
    } finally { setLoadingMore(false); }
  };

  const loadMoreReplies = async (discussion: CampaignDiscussionItem) => {
    if (replyBusy[discussion.id]) return;
    setReplyBusy((current) => ({ ...current, [discussion.id]: true }));
    setError("");
    try {
      const cursor = replyFullLoaded[discussion.id] ? replyCursors[discussion.id] : null;
      const query = cursor ? `?limit=20&cursor=${encodeURIComponent(cursor)}` : "?limit=20";
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}/replies${query}`, { credentials: "include" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "دریافت پاسخ‌ها انجام نشد.");
      const incoming: CampaignDiscussionReply[] = Array.isArray(payload.replies)
        ? payload.replies.map((reply: Record<string, unknown>) => ({
            id: String(reply.id ?? ""),
            user: String(reply.user ?? "کاربر رواج"),
            avatar: typeof reply.avatar === "string" ? reply.avatar : null,
            plusBadge: reply.plusBadge === true,
            role: String(reply.role ?? "کاربر"),
            text: String(reply.text ?? ""),
            time: reply.time ? String(reply.time) : new Date(String(reply.createdAt ?? Date.now())).toLocaleDateString("fa-IR"),
          }))
        : [];
      setItems((current) => current.map((item) => {
        if (item.id !== discussion.id) return item;
        const replies = replyFullLoaded[discussion.id]
          ? [...item.replies, ...incoming.filter((reply) => !item.replies.some((existing) => existing.id === reply.id))]
          : incoming;
        return { ...item, replies, hasMoreReplies: Boolean(payload.nextCursor), replyCount: Math.max(item.replyCount, replies.length) };
      }));
      setReplyFullLoaded((current) => ({ ...current, [discussion.id]: true }));
      setReplyCursors((current) => ({ ...current, [discussion.id]: payload.nextCursor ?? null }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "دریافت پاسخ‌ها انجام نشد.");
    } finally { setReplyBusy((current) => ({ ...current, [discussion.id]: false })); }
  };

  const submit = async () => {
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ question, tag }) });
      if (response.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`; return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.discussion) throw new Error(payload.error || payload.message || "ثبت گفت‌وگو ناموفق بود.");
      setItems((current) => [payload.discussion as CampaignDiscussionItem, ...current]);
      setText("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ثبت گفت‌وگو ناموفق بود."); }
    finally { setBusy(false); }
  };

  const submitReply = async (discussion: CampaignDiscussionItem) => {
    const replyText = String(replyDrafts[discussion.id] ?? "").trim();
    if (!replyText || replyBusy[discussion.id]) return;
    setReplyBusy((current) => ({ ...current, [discussion.id]: true }));
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}/replies`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ text: replyText }) });
      if (response.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`; return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.reply) throw new Error(payload.error || "ثبت پاسخ انجام نشد.");
      const reply: CampaignDiscussionReply = {
        id: String(payload.reply.id ?? `reply-${Date.now()}`),
        user: String(payload.reply.user ?? "شما"),
        avatar: typeof payload.reply.avatar === "string" ? payload.reply.avatar : null,
        plusBadge: payload.reply.plusBadge === true,
        role: String(payload.reply.role ?? "کاربر"),
        text: String(payload.reply.text ?? replyText),
        time: String(payload.reply.time ?? "همین حالا"),
      };
      setItems((current) => current.map((item) => item.id === discussion.id ? { ...item, replies: [...item.replies, reply], replyCount: item.replyCount + 1 } : item));
      setReplyDrafts((current) => ({ ...current, [discussion.id]: "" }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ثبت پاسخ انجام نشد."); }
    finally { setReplyBusy((current) => ({ ...current, [discussion.id]: false })); }
  };

  const toggleLike = async (discussion: CampaignDiscussionItem) => {
    if (discussionBusyId) return;
    setDiscussionBusyId(discussion.id);
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}/like`, { method: "POST", credentials: "include" });
      if (response.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`; return; }
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; likes?: number; liked?: boolean; error?: string; message?: string };
      if (!response.ok || payload.ok === false || typeof payload.likes !== "number" || typeof payload.liked !== "boolean") {
        throw new Error(payload.message || payload.error || "ثبت پسندیدن ناموفق بود.");
      }
      setItems((current) => current.map((item) => item.id === discussion.id
        ? { ...item, likes: payload.likes!, likedByMe: payload.liked! } : item));
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ثبت پسندیدن ناموفق بود.";
      setError(reason);
      showDashboardToast({ type: "error", title: "ثبت پسندیدن ناموفق بود", description: reason });
    } finally { setDiscussionBusyId(null); }
  };

  const saveEdit = async (discussion: CampaignDiscussionItem) => {
    const question = editText.trim();
    if (!question || discussionBusyId) return;
    if (question === discussion.question) { setEditingId(null); return; }
    setDiscussionBusyId(discussion.id);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ question }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; error?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "ویرایش گفت‌وگو ذخیره نشد.");
      setItems((current) => current.map((item) => item.id === discussion.id ? { ...item, question } : item));
      setEditingId(null);
      showDashboardToast({ type: "success", title: "گفت‌وگو ویرایش شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ویرایش گفت‌وگو ذخیره نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "ویرایش گفت‌وگو ناموفق بود", description: reason });
    } finally { setDiscussionBusyId(null); }
  };

  const remove = async (discussion: CampaignDiscussionItem) => {
    if (discussionBusyId || !window.confirm("این گفت‌وگو حذف شود؟")) return;
    setDiscussionBusyId(discussion.id);
    setError("");
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}`, { method: "DELETE", credentials: "include" });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; error?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "حذف گفت‌وگو ناموفق بود.");
      setItems((current) => current.filter((item) => item.id !== discussion.id));
      showDashboardToast({ type: "success", title: "گفت‌وگو حذف شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "حذف گفت‌وگو ناموفق بود.";
      setError(reason);
      showDashboardToast({ type: "error", title: "حذف گفت‌وگو ناموفق بود", description: reason });
    } finally { setDiscussionBusyId(null); }
  };

  const report = async (discussion: CampaignDiscussionItem) => {
    if (discussionBusyId) return;
    setDiscussionBusyId(discussion.id);
    try {
      const response = await fetch(`/api/hamrahi/${encodeURIComponent(slug)}/discussions/${encodeURIComponent(discussion.id)}/report`, {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ reason: "محتوای نامناسب" }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; error?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "ثبت گزارش ناموفق بود.");
      showDashboardToast({ type: "success", title: "گزارش برای بررسی ارسال شد" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ثبت گزارش ناموفق بود.";
      setError(reason);
      showDashboardToast({ type: "error", title: "ثبت گزارش ناموفق بود", description: reason });
    } finally { setDiscussionBusyId(null); }
  };

  const toggleClosed = async () => {
    if (discussionBusyId) return;
    setDiscussionBusyId("settings");
    const next = !closed;
    try {
      const response = await fetch(`/api/campaigns/${encodeURIComponent(slug)}/discussion-settings`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ closed: next }),
      });
      const payload = await response.json().catch(() => ({})) as { ok?: boolean; message?: string; error?: string };
      if (!response.ok || payload.ok === false) throw new Error(payload.message || payload.error || "تغییر وضعیت گفت‌وگوها ذخیره نشد.");
      setClosed(next);
      showDashboardToast({ type: "success", title: next ? "گفت‌وگوهای جدید بسته شدند" : "گفت‌وگوهای جدید باز شدند" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "تغییر وضعیت گفت‌وگوها ذخیره نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "تغییر وضعیت ناموفق بود", description: reason });
    } finally { setDiscussionBusyId(null); }
  };

  return (
    <div className="space-y-4 scroll-mt-28" dir="rtl">
      <div className="rounded-2xl border border-violet-100 bg-white p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><MessageCircle className="h-5 w-5 text-violet-600" /> گفت‌وگو درباره این همراهی</div>
        {isOwner ? <button type="button" disabled={discussionBusyId !== null} onClick={toggleClosed} className="mb-3 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700">{closed ? "بازکردن گفت‌وگوها" : "بستن گفت‌وگوهای جدید"}</button> : null}
        {error ? <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700">{error}</p> : null}
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} disabled={closed && !isOwner} placeholder="سوال، تجربه یا پیشنهادت را بنویس…" className="min-h-20 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-1.5">{CAMPAIGN_DISCUSSION_TAGS.map((discussionTag) => <button key={discussionTag} type="button" onClick={() => setTag(discussionTag)} className={cn("rounded-full px-3 py-1.5 text-[11px] font-black transition", tag === discussionTag ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-500 hover:bg-violet-50 hover:text-violet-700")}>{discussionTag}</button>)}</div><button type="button" onClick={submit} disabled={busy || !text.trim() || (closed && !isOwner)} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />} ثبت گفت‌وگو</button></div>
      </div>

      {loading ? <p className="text-center text-sm font-bold text-slate-400">در حال بارگذاری گفت‌وگوها…</p> : loadError ? <div role="alert" className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-sm font-bold text-rose-700">{loadError}</p><button type="button" onClick={() => { setLoadError(""); setLoading(true); setReloadVersion((v) => v + 1); }} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div> : items.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز گفت‌وگویی ثبت نشده. اولین نفر باش!</p> : <div className="space-y-3">
        {items.map((discussion) => <article key={discussion.id} id={discussionAnchorId(discussion.id)} tabIndex={highlightId === discussion.id ? -1 : undefined} className={cn("scroll-mt-28 rounded-2xl border bg-white p-3 transition-all duration-500 sm:p-4", highlightId === discussion.id ? "border-violet-300 bg-violet-50/60 ring-2 ring-violet-300" : "border-slate-200")}>
          <div className="flex items-start gap-3"><IdentityAvatar avatar={discussion.avatar} name={discussion.user} plusBadge={discussion.plusBadge === true} className="h-9 w-9" avatarClassName="rounded-xl bg-violet-50 text-xs font-black text-violet-700 ring-1 ring-violet-100" imgClassName="h-full w-full object-cover" /><div className="min-w-0 flex-1 text-right">
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><p className="font-black text-slate-900">{discussion.isMine ? "شما" : discussion.user}</p><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-500">{discussion.role}</span></div><div className="flex flex-wrap gap-1.5">{discussion.tags.map((discussionTag) => <span key={discussionTag} className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-600">{discussionTag}</span>)}</div></div>
            {editingId === discussion.id ? <div className="mt-2"><textarea value={editText} onChange={(e) => setEditText(e.target.value)} className="min-h-16 w-full resize-none rounded-2xl border border-violet-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:ring-4 focus:ring-violet-100" /><div className="mt-2 flex gap-2"><button type="button" onClick={() => saveEdit(discussion)} className="rounded-xl bg-violet-700 px-4 py-2 text-xs font-black text-white">ذخیره</button><button type="button" onClick={() => setEditingId(null)} className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-black text-slate-600">انصراف</button></div></div> : <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">{discussion.question}</p>}

            {discussion.replies.length ? <div className="mt-3 space-y-2 border-r-2 border-violet-100 pr-3">{discussion.replies.map((reply) => <div key={reply.id} className="rounded-xl bg-violet-50/50 p-3"><div className="flex items-center gap-2"><IdentityAvatar avatar={reply.avatar} name={reply.user} plusBadge={reply.plusBadge === true} className="h-7 w-7" avatarClassName="rounded-lg bg-white text-[10px] font-black text-violet-700 ring-1 ring-violet-100" imgClassName="h-full w-full object-cover" /><div className="flex flex-wrap gap-2 text-[11px] font-black text-slate-500"><span>{reply.user}</span><span>·</span><span>{reply.role}</span><span className="text-slate-400">{reply.time}</span></div></div><p className="mt-1 text-xs font-bold leading-6 text-slate-600">{reply.text}</p></div>)}</div> : null}
            {discussion.hasMoreReplies || replyCursors[discussion.id] ? <button type="button" disabled={replyBusy[discussion.id]} onClick={() => loadMoreReplies(discussion)} className="mt-2 inline-flex items-center gap-2 rounded-xl bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 disabled:opacity-50">{replyBusy[discussion.id] ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}{replyFullLoaded[discussion.id] ? "پاسخ‌های بیشتر" : `نمایش همه پاسخ‌ها (${toPersianDigits(discussion.replyCount)})`}</button> : null}

            {(!closed || isOwner) ? <div className="mt-3 flex gap-2"><input value={replyDrafts[discussion.id] ?? ""} onChange={(e) => setReplyDrafts((current) => ({ ...current, [discussion.id]: e.target.value }))} maxLength={1000} placeholder="پاسخ خودت را بنویس…" className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 outline-none focus:border-violet-300 focus:bg-white" /><button type="button" onClick={() => submitReply(discussion)} disabled={replyBusy[discussion.id] || !String(replyDrafts[discussion.id] ?? "").trim()} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-xs font-black text-white disabled:opacity-50">{replyBusy[discussion.id] ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessageCircle className="h-3.5 w-3.5" />} پاسخ</button></div> : null}

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2.5"><button type="button" onClick={() => toggleLike(discussion)} className={cn("inline-flex items-center gap-1 text-xs font-black transition", discussion.likedByMe ? "text-violet-700" : "text-slate-400 hover:text-violet-700")}><Heart className={cn("h-4 w-4", discussion.likedByMe && "fill-current")} /> مفید بود ({discussion.likes})</button>{discussion.isMine && editingId !== discussion.id ? <><button type="button" onClick={() => { setEditingId(discussion.id); setEditText(discussion.question); }} className="inline-flex items-center gap-1 text-xs font-black text-slate-400 hover:text-violet-700"><Pencil className="h-3.5 w-3.5" /> ویرایش</button><button type="button" onClick={() => remove(discussion)} className="inline-flex items-center gap-1 text-xs font-black text-slate-400 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /> حذف</button></> : null}{!discussion.isMine ? <button type="button" onClick={() => report(discussion)} className="inline-flex items-center gap-1 text-xs font-black text-slate-400 hover:text-rose-600"><ShieldCheck className="h-3.5 w-3.5" /> گزارش</button> : null}</div>
          </div></div>
        </article>)}
        {nextCursor ? <button type="button" disabled={loadingMore} onClick={() => void loadMoreDiscussions()} className="mx-auto flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-5 text-xs font-black text-violet-700 disabled:opacity-50">{loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null} گفت‌وگوهای بیشتر</button> : null}
      </div>}
    </div>
  );
}
