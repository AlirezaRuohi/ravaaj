"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Loader2, Plus, Save, ShieldCheck, Trash2, Users } from "lucide-react";
import { PageHeader } from "./AdminPrimitives";
import { parsePaymentGatewayInput } from "@/lib/payments/gateway-input-validation";

type UserOption = { id: string; name: string | null; phone: string | null; email: string | null };
type Gateway = {
  id: string;
  key: string;
  displayName: string;
  provider: string;
  mode: string;
  description: string | null;
  active: boolean;
  accessMode: string;
  sortOrder: number;
  allowedUsers: UserOption[];
  _count: { payments: number };
};
type FormState = Omit<Gateway, "id" | "allowedUsers" | "_count"> & { id?: string; allowedUserIds: string[] };

const EMPTY: FormState = { key: "", displayName: "", provider: "zarinpal", mode: "sandbox", description: "", active: false, accessMode: "authenticated", sortOrder: 10, allowedUserIds: [] };

function fromGateway(gateway: Gateway): FormState {
  return { id: gateway.id, key: gateway.key, displayName: gateway.displayName, provider: gateway.provider, mode: gateway.mode, description: gateway.description ?? "", active: gateway.active, accessMode: gateway.accessMode, sortOrder: gateway.sortOrder, allowedUserIds: gateway.allowedUsers.map((user) => user.id) };
}

export function PaymentGatewaysAdminClient() {
  const [gateways, setGateways] = useState<Gateway[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/payment-gateways", { credentials: "include", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "دریافت درگاه‌ها ناموفق بود.");
      const loadedGateways = (data.gateways ?? []) as Gateway[];
      setGateways(loadedGateways);
      const userMap = new Map<string, UserOption>();
      for (const gateway of loadedGateways) for (const user of gateway.allowedUsers) userMap.set(user.id, user);
      for (const user of (data.users ?? []) as UserOption[]) userMap.set(user.id, user);
      setUsers([...userMap.values()]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دریافت درگاه‌ها ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/admin/payment-gateways?q=${encodeURIComponent(normalized)}`, { credentials: "include", cache: "no-store", signal: controller.signal })
        .then((response) => response.ok ? response.json() : Promise.reject(new Error("user_search_failed")))
        .then((data: { users?: UserOption[] }) => {
          setUsers((current) => {
            const merged = new Map(current.map((user) => [user.id, user]));
            for (const user of data.users ?? []) merged.set(user.id, user);
            return [...merged.values()];
          });
        })
        .catch(() => undefined);
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  const visibleUsers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return users.filter((user) => form.allowedUserIds.includes(user.id)).concat(users.filter((user) => !form.allowedUserIds.includes(user.id)).slice(0, 40));
    return users.filter((user) => `${user.name ?? ""} ${user.phone ?? ""} ${user.email ?? ""} ${user.id}`.toLowerCase().includes(normalized)).slice(0, 80);
  }, [query, users, form.allowedUserIds]);

  function toggleUser(userId: string) {
    if (!form.allowedUserIds.includes(userId) && form.allowedUserIds.length >= 1000) {
      setMessage("حداکثر ۱۰۰۰ کاربر را می‌توان انتخاب کرد.");
      return;
    }
    setForm((current) => ({
      ...current,
      allowedUserIds: current.allowedUserIds.includes(userId)
        ? current.allowedUserIds.filter((id) => id !== userId)
        : [...current.allowedUserIds, userId],
    }));
  }

  async function save() {
    const validation = parsePaymentGatewayInput(form, { idMode: form.id ? "required" : "forbidden" });
    if (!validation.ok) {
      setMessage(validation.error);
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/payment-gateways", { method: form.id ? "PATCH" : "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(validation.data) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "ذخیره درگاه ناموفق بود.");
      setMessage("تنظیمات درگاه ذخیره شد.");
      setForm(EMPTY);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره درگاه ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(gateway: Gateway) {
    if (!window.confirm(`درگاه «${gateway.displayName}» غیرفعال/حذف شود؟`)) return;
    const response = await fetch(`/api/admin/payment-gateways?id=${encodeURIComponent(gateway.id)}`, { method: "DELETE", credentials: "include" });
    const data = await response.json();
    setMessage(response.ok ? (data.disabled ? "درگاه به‌دلیل داشتن سابقه پرداخت غیرفعال شد." : "درگاه حذف شد.") : data.message || "حذف ناموفق بود.");
    if (response.ok) { setForm(EMPTY); await load(); }
  }

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader title="مدیریت درگاه‌های پرداخت" description="افزودن، فعال‌سازی و اولویت‌بندی درگاه‌هایی که کاربر هنگام پرداخت انتخاب می‌کند." badge="مالی حساس" />

      {message ? <p role="status" className="rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm font-black text-violet-700">{message}</p> : null}

      <section className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <div className="space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-black text-slate-900">درگاه‌های ثبت‌شده</h2><button type="button" onClick={() => setForm(EMPTY)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-50 px-3 text-xs font-black text-violet-700 transition-colors hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><Plus className="h-4 w-4" />درگاه جدید</button></div>
          {loading ? <div className="grid place-items-center rounded-2xl border border-slate-200 bg-white p-12"><Loader2 className="h-6 w-6 animate-spin text-violet-700" /></div> : gateways.length ? gateways.map((gateway) => (
            <article key={gateway.id} className={`rounded-2xl border bg-white p-4 ${form.id === gateway.id ? "border-violet-300 ring-2 ring-violet-100" : "border-slate-200"}`}>
              <button type="button" onClick={() => setForm(fromGateway(gateway))} className="w-full text-right">
                <div className="flex items-start justify-between gap-3"><div><p className="font-black text-slate-900">{gateway.displayName}</p><p className="mt-1 text-xs font-bold text-slate-400" dir="ltr">{gateway.key} · {gateway.provider}</p></div><span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${gateway.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{gateway.active ? "فعال" : "غیرفعال"}</span></div>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold text-slate-500"><span className="rounded-lg bg-slate-50 px-2 py-1">{gateway.accessMode === "allowlist" ? `${gateway.allowedUsers.length} کاربر منتخب` : "همه کاربران واردشده"}</span><span className="rounded-lg bg-slate-50 px-2 py-1">{gateway._count.payments} پرداخت</span><span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-700">{gateway.mode === "sandbox" ? "محیط توسعه" : "عملیاتی"}</span></div>
              </button>
              <button type="button" onClick={() => void remove(gateway)} className="mt-3 inline-flex items-center gap-1 text-xs font-black text-rose-600"><Trash2 className="h-4 w-4" />حذف/غیرفعال‌سازی</button>
            </article>
          )) : <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm font-bold text-slate-400">درگاهی ثبت نشده است.</div>}
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-5 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-violet-700" /><h2 className="font-black text-slate-900">{form.id ? "ویرایش درگاه" : "افزودن درگاه"}</h2></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="نام نمایشی"><input value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} className="admin-gateway-input" placeholder="مثلاً زرین‌پال" required minLength={3} maxLength={100} /></Field>
            <Field label="کلید فنی"><input value={form.key} onChange={(event) => setForm({ ...form, key: event.target.value.toLowerCase() })} className="admin-gateway-input text-left" dir="ltr" placeholder="zarinpal-main" required minLength={3} maxLength={40} pattern="[a-z0-9][a-z0-9-]{2,39}" /></Field>
            <Field label="Provider"><select value={form.provider} onChange={(event) => { const provider = event.target.value; setForm({ ...form, provider, mode: provider === "demo" ? "sandbox" : form.mode, active: provider === "demo" ? form.active : false }); }} className="admin-gateway-input"><option value="zarinpal">زرین‌پال</option><option value="idpay">آیدی‌پی</option><option value="nextpay">نکست‌پی</option><option value="custom">درگاه سفارشی</option><option value="demo">درگاه داخلی رواج</option></select></Field>
            <Field label="حالت اجرا"><select value={form.mode} onChange={(event) => setForm({ ...form, mode: event.target.value })} className="admin-gateway-input"><option value="sandbox">Sandbox / توسعه</option><option value="live" disabled={form.provider === "demo"}>Live / عملیاتی</option></select></Field>
            <Field label="ترتیب نمایش"><input type="number" min={0} max={10000} step={1} required value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })} className="admin-gateway-input" /></Field>
            <Field label="دامنه دسترسی"><select value={form.accessMode} onChange={(event) => setForm({ ...form, accessMode: event.target.value })} className="admin-gateway-input"><option value="allowlist">فقط کاربران منتخب</option><option value="authenticated">همه کاربران واردشده</option></select></Field>
            <Field label="توضیح" wide><textarea value={form.description ?? ""} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={3} maxLength={500} className="admin-gateway-input h-auto py-3" placeholder="متنی که کاربر هنگام انتخاب درگاه می‌بیند" /></Field>
          </div>

          {form.accessMode === "allowlist" ? <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/40 p-4"><div className="flex items-center gap-2"><Users className="h-4 w-4 text-violet-700" /><p className="text-sm font-black text-slate-800">کاربران مجاز ({form.allowedUserIds.length})</p></div><input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={120} className="admin-gateway-input mt-3" placeholder="جست‌وجوی نام، موبایل، ایمیل یا شناسه" /><div className="mt-3 max-h-56 space-y-2 overflow-y-auto pl-1">{visibleUsers.map((user) => <label key={user.id} className="flex cursor-pointer items-center gap-3 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-600 ring-1 ring-violet-100"><input type="checkbox" checked={form.allowedUserIds.includes(user.id)} onChange={() => toggleUser(user.id)} className="accent-violet-700" /><span className="min-w-0"><span className="block truncate font-black text-slate-800">{user.name || "کاربر بدون نام"}</span><span className="block truncate text-[10px] text-slate-400" dir="ltr">{user.phone || user.email || user.id}</span></span></label>)}</div></div> : null}

          <label className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm font-black text-slate-700"><input type="checkbox" checked={form.active} disabled={form.provider !== "demo"} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="accent-violet-700" />فعال و قابل نمایش به کاربران مجاز</label>
          {form.provider !== "demo" ? <p className="mt-2 text-xs font-bold leading-6 text-amber-700">این Provider ثبت می‌شود، اما تا زمان افزودن کلیدهای مرچنت و Adapter سرور قابل فعال‌سازی نیست. پس از آماده‌شدن Adapter، بدون تغییر صفحه پرداخت در فهرست کاربران نمایش داده می‌شود.</p> : null}
          <button type="button" onClick={() => void save()} disabled={saving} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-black text-white transition-colors hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 disabled:opacity-50">{saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}ذخیره تنظیمات درگاه</button>
        </section>
      </section>
      <style jsx global>{`.admin-gateway-input{height:44px;width:100%;border-radius:12px;border:1px solid #e2e8f0;background:#fff;padding:0 12px;font-size:13px;font-weight:700;outline:none}.admin-gateway-input:focus{border-color:#8b5cf6;box-shadow:0 0 0 4px #f5f3ff}`}</style>
    </div>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={wide ? "sm:col-span-2" : ""}><span className="mb-2 block text-xs font-black text-slate-600">{label}</span>{children}</label>;
}
