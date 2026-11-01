"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, ArrowRight, Loader2, RotateCcw, ShieldAlert, Trash2, Package, Image as ImageIcon, Users, MessageSquare, MessageCircle, LifeBuoy, ShieldCheck, Lightbulb, Handshake, BookOpen, Layers, Link2 } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { Button, Card, PageHeader } from "./AdminPrimitives";

type Kind = "products" | "media" | "users" | "comments" | "replies" | "tickets" | "ticketMessages" | "complaints" | "needs" | "campaigns" | "blog" | "categories" | "referralLinks";
type Category = { kind: Kind; title: string; count: number };
type Entry = { kind: Kind; id: string; title: string; status: string; reason: string; archivedAt: string; by: string; legacy?: boolean };
type Pending = { entry: Entry; action: "restore" | "purge" };

const icons = { products: Package, media: ImageIcon, users: Users, comments: MessageSquare, replies: MessageCircle, tickets: LifeBuoy, ticketMessages: MessageSquare, complaints: ShieldCheck, needs: Lightbulb, campaigns: Handshake, blog: BookOpen, categories: Layers, referralLinks: Link2 };
const digits = (value: number) => new Intl.NumberFormat("fa-IR").format(value);

export function DeletionArchiveClient() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Entry[]>([]);
  const [canPurge, setCanPurge] = useState(false);
  const [selected, setSelected] = useState<Kind | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/deletion-archive", { cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "خواندن بایگانی ناموفق بود.");
      setCategories(body.categories || []);
      setItems(body.items || []);
      setCanPurge(Boolean(body.canPurge));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در خواندن بایگانی");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(refresh), [refresh]);

  const activeCategory = categories.some((entry) => entry.kind === selected) ? selected : null;
  const visible = useMemo(() => items.filter((item) => item.kind === activeCategory), [items, activeCategory]);

  function ask(entry: Entry, action: "restore" | "purge") {
    setPending({ entry, action });
    setConfirmation("");
    setReason("");
    setError("");
  }

  async function importOld() {
    if (!canPurge || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/deletion-archive", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import_legacy" }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "بررسی حذف‌های قدیمی ناموفق بود.");
      setNotice(body.message || "موارد قدیمی بررسی شدند.");
      await refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "خطا در ثبت حذف‌های قدیمی");
    } finally { setSaving(false); }
  }

  async function execute() {
    if (!pending || saving) return;
    if (pending.action === "purge" && (confirmation !== "حذف دائمی" || reason.trim().length < 5)) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/deletion-archive", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: pending.entry.kind, id: pending.entry.id,
          action: pending.action, confirm: confirmation, reason,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "عملیات انجام نشد.");
      setNotice(body.message || "عملیات انجام شد.");
      setPending(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader
        title="بایگانی حذف‌شده‌ها"
        description="حذف اولیه قابل بازیابی است. تنها مدیر کل می‌تواند از این صفحه حذف دائمی انجام دهد."
        badge="بایگانی امن"
        action={<div className="flex flex-wrap gap-2">
          {canPurge ? <Button variant="secondary" disabled={loading || saving} onClick={() => void importOld()}>ثبت حذف‌های قدیمی</Button> : null}
          <Button variant="secondary" onClick={refresh} disabled={loading}><RotateCcw className="h-4 w-4" /> تازه‌سازی</Button>
        </div>}
      />
      {notice ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{notice}</p> : null}
      {error && !pending ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{error}</p> : null}
      {loading ? <Card className="grid min-h-52 place-items-center"><Loader2 className="h-7 w-7 animate-spin text-violet-600" /></Card> : categories.length === 0 ? (
        <Card className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-3xl bg-violet-50 text-violet-600"><Archive className="h-8 w-8" /></span>
          <h2 className="text-lg font-black text-slate-900">بایگانی هنوز خالی است</h2>
          <p className="max-w-md text-sm font-medium leading-7 text-slate-500">موارد حذف‌شده از بخش‌های مختلف پنل اینجا قابل بازیابی یا حذف دائمی کنترل‌شده هستند.</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map((category) => {
              const Icon = icons[category.kind];
              const active = category.kind === activeCategory;
              return (
                <button key={category.kind} type="button" onClick={() => setSelected(active ? null : category.kind)}
                  aria-pressed={active}
                  className={"flex min-h-28 items-center gap-4 rounded-2xl border p-5 text-right transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 " + (active ? "border-violet-400 bg-violet-50 shadow-sm" : "border-violet-100 bg-white hover:border-violet-300")}>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><Icon className="h-6 w-6" /></span>
                  <span className="flex-1"><strong className="block text-base font-black text-slate-900">{category.title}</strong><span className="mt-1 block text-xs font-bold text-slate-500">{digits(category.count)} مورد حذف‌شده</span></span>
                  <span className="rounded-full bg-violet-700 px-3 py-1 text-xs font-black text-white">{digits(category.count)}</span>
                </button>
              );
            })}
          </div>
          {activeCategory ? (
            <Card className="p-4 sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <h2 className="text-base font-black text-slate-900">آیتم‌های حذف‌شده ({digits(visible.length)})</h2>
                <button type="button" onClick={() => setSelected(null)} className="inline-flex items-center gap-1 text-xs font-bold text-violet-700"><ArrowRight className="h-4 w-4" /> دسته‌ها</button>
              </div>
              <div className="space-y-3">
                {visible.map((entry) => (
                  <div key={entry.kind + ":" + entry.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-black text-slate-900">{entry.title}</h3>
                      <p className="mt-1 break-all text-xs text-slate-500" dir="ltr">{entry.id}</p>
                      <p className="mt-2 text-xs text-slate-500">تاریخ حذف: {new Date(entry.archivedAt).toLocaleString("fa-IR")} | علت: {entry.reason}</p>
                      {entry.legacy ? <p className="mt-1 text-xs font-bold text-amber-700">حذف قدیمی؛ وضعیت قبل از حذف ذخیره نشده و بازیابی ممکن نیست.</p> : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {!entry.legacy ? <Button variant="secondary" onClick={() => ask(entry, "restore")}><RotateCcw className="h-4 w-4" /> بازیابی</Button> : null}
                      {canPurge ? <Button variant="danger" onClick={() => ask(entry, "purge")}><Trash2 className="h-4 w-4" /> حذف دائمی</Button> : null}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </>
      )}

      {pending ? (
        <div role="presentation" className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="archive-dialog-title" className="w-full max-w-lg space-y-4 rounded-3xl border border-violet-100 bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex items-center gap-2 text-violet-700"><ShieldAlert className="h-5 w-5" /><h2 id="archive-dialog-title" className="text-lg font-black text-slate-900">{pending.action === "purge" ? "تأیید حذف دائمی" : "بازیابی از بایگانی"}</h2></div>
            <p className="text-sm font-bold leading-7 text-slate-600">{pending.entry.title}</p>
            {pending.action === "purge" ? (
              <>
                <p className="text-xs font-medium leading-6 text-rose-700">این عملیات برگشت‌ناپذیر است. اگر رکورد وابستگی مالی یا اطلاعاتی داشته باشد، حذف دائمی مسدود می‌شود.</p>
                <label className="block space-y-2"><span className="text-xs font-black text-slate-700">دلیل حذف دائمی</span><textarea className="admin-textarea w-full" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="دلیل را وارد کن..." /></label>
                <label className="block space-y-2"><span className="text-xs font-black text-slate-700">برای تأیید، عبارت «حذف دائمی» را بنویس</span><input className="admin-input w-full" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" /></label>
              </>
            ) : <p className="text-xs font-medium leading-6 text-slate-500">پس از بازیابی، رکورد با وضعیت قبلی به فهرست مدیریت برمی‌گردد. اگر رسانه هنگام حذف از محتواهای متصل جدا شده باشد، اتصال‌های قبلی به‌طور خودکار برقرار نمی‌شوند.</p>}
            {error ? <p role="alert" className="text-xs font-bold leading-6 text-rose-700">{error}</p> : null}
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <Button variant="secondary" disabled={saving} onClick={() => { setPending(null); setError(""); }}>انصراف</Button>
              <Button variant={pending.action === "purge" ? "danger" : "primary"} disabled={saving || (pending.action === "purge" && (confirmation !== "حذف دائمی" || reason.trim().length < 5))} onClick={() => void execute()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {pending.action === "purge" ? "حذف برای همیشه" : "بازیابی آیتم"}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
