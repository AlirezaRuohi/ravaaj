"use client";

import Link from "next/link";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Edit3,
  Eye,
  Fingerprint,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { AdminToast, Badge, Button, Card, FilterSelect, PageHeader, PermissionNotice, RiskBadge, StatusBadge, cn } from "./AdminPrimitives";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";
import { formatMoney, getRisk, getStatus, type AnyRecord } from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { useDebouncedValue } from "../_hooks/useDebouncedValue";
import { normalizeNationalCode } from "@/lib/auth/national-code";
import { AdminAvatarUploadField } from "./AdminAvatarUploadField";
import { ResilientImage } from "@/components/media/ResilientImage";

type ToastMessage = { type: "ok" | "error" | "warning"; text: string } | null;
type UserFormTab = "basic" | "access" | "finance" | "moderation";

export type UserForm = {
  id: string;
  name: string;
  provisionedByAdmin: boolean;
  claimStatus: string;
  requestKey: string;
  username: string;
  displayName: string;
  phone: string;
  email: string;
  nationalCode: string;
  birthDate: string;
  gender: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  avatarUrl: string;
  bio: string;
  status: string;
  riskLevel: string;
  kycStatus: string;
  verified: boolean;
  phoneVerified: boolean;
  emailVerified: boolean;
  credit: string;
  trustScore: string;
  segment: string;
  source: string;
  referralCode: string;
  tagsText: string;
  badgesText: string;
  restrictions: string[];
  restrictionReason: string;
  loginBlockedUntil: string;
  internalNote: string;
};

const STATUS_OPTIONS = [
  { value: "all", label: "همه وضعیت‌ها" },
  { value: "active", label: "فعال", hint: "ورود و فعالیت مجاز" },
  { value: "needs_review", label: "نیازمند بررسی", hint: "احراز یا رفتار مشکوک" },
  { value: "limited", label: "محدود", hint: "بعضی قابلیت‌ها بسته است" },
  { value: "suspended", label: "تعلیق‌شده", hint: "توقف موقت حساب" },
  { value: "banned", label: "مسدود", hint: "عدم اجازه فعالیت" },
  { value: "removed", label: "حذف نمایشی", hint: "حساب از پنل عادی حذف شده" },
];


const KYC_OPTIONS = [
  { value: "not_started", label: "شروع نشده" },
  { value: "pending", label: "در انتظار بررسی" },
  { value: "verified", label: "احراز شده" },
  { value: "rejected", label: "رد شده" },
];

const VERIFICATION_OPTIONS = [
  { value: "all", label: "همه کاربران" },
  { value: "verified", label: "تأییدشده" },
  { value: "unverified", label: "تأییدنشده" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "جدیدترین" },
  { value: "last_activity", label: "آخرین فعالیت" },
  { value: "risk", label: "ریسک بالاتر" },
  { value: "credit", label: "اعتبار بیشتر" },
  { value: "comments", label: "کامنت بیشتر" },
];

const RISK_OPTIONS = [
  { value: "all", label: "همه ریسک‌ها" },
  { value: "low", label: "کم" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "بالا" },
  { value: "critical", label: "بحرانی" },
];

const RESTRICTION_OPTIONS = [
  { value: "commenting", label: "ثبت کامنت" },
  { value: "messaging", label: "پیام خصوصی" },
  { value: "supporting", label: "همراهی/پرداخت" },
  { value: "need_posting", label: "ثبت نیاز" },
  { value: "campaign_follow", label: "دنبال‌کردن کمپین" },
  { value: "product_submit", label: "ثبت محصول" },
  { value: "withdrawal", label: "برداشت/تسویه" },
];

function emptyForm(): UserForm {
  return {
    id: "",
    name: "",
    provisionedByAdmin: false,
    claimStatus: "",
    requestKey: crypto.randomUUID(),
    username: "",
    displayName: "",
    phone: "",
    email: "",
    nationalCode: "",
    birthDate: "",
    gender: "not_set",
    province: "",
    city: "",
    address: "",
    postalCode: "",
    avatarUrl: "",
    bio: "",
    status: "active",
    riskLevel: "low",
    kycStatus: "not_started",
    verified: false,
    phoneVerified: false,
    emailVerified: false,
    credit: "0",
    trustScore: "0",
    segment: "عمومی",
    source: "admin_panel",
    referralCode: "",
    tagsText: "",
    badgesText: "",
    restrictions: [],
    restrictionReason: "",
    loginBlockedUntil: "",
    internalNote: "",
  };
}

export function userToForm(record: AnyRecord): UserForm {
  return {
    ...emptyForm(),
    id: String(record.id ?? ""),
    name: String(record.name ?? record.title ?? ""),
    provisionedByAdmin: record.provisionedByAdmin === true,
    claimStatus: String(record.claimStatus ?? ""),
    requestKey: "",
    username: String(record.username ?? ""),
    displayName: String(record.displayName ?? record.name ?? record.title ?? ""),
    phone: String(record.phone ?? ""),
    email: String(record.email ?? ""),
    nationalCode: String(record.nationalCode ?? record.idNumber ?? ""),
    birthDate: String(record.birthDate ?? ""),
    gender: String(record.gender ?? "not_set"),
    province: String(record.province ?? ""),
    city: String(record.city ?? ""),
    address: String(record.address ?? ""),
    postalCode: String(record.postalCode ?? ""),
    avatarUrl: String(record.avatarUrl ?? record.avatar ?? ""),
    bio: String(record.bio ?? ""),
    status: String(record.status ?? "active"),
    riskLevel: String(record.riskLevel ?? "low"),
    kycStatus: String(record.kycStatus ?? "not_started"),
    verified: Boolean(record.verified ?? record.profileCompleted),
    phoneVerified: Boolean(record.phoneVerified ?? record.phoneVerifiedAt),
    emailVerified: Boolean(record.emailVerified ?? record.emailVerifiedAt),
    credit: String(record.credit ?? 0),
    trustScore: String(record.trustScore ?? 0),
    segment: String(record.segment ?? "عمومی"),
    source: String(record.source ?? ""),
    referralCode: String(record.referralCode ?? ""),
    tagsText: Array.isArray(record.tags) ? record.tags.join("، ") : String(record.tagsText ?? record.tags ?? ""),
    badgesText: Array.isArray(record.badges) ? record.badges.join("، ") : String(record.badgesText ?? record.badges ?? ""),
    restrictions: Array.isArray(record.restrictions) ? record.restrictions.map(String) : [],
    restrictionReason: String(record.restrictionReason ?? ""),
    loginBlockedUntil: String(record.loginBlockedUntil ?? ""),
    internalNote: String(record.internalNote ?? ""),
  };
}

function asNumber(value: unknown) {
  const numeric = Number(String(value ?? "0").replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[^\d-]/g, ""));
  return Number.isFinite(numeric) ? numeric : 0;
}

function riskScore(row: AnyRecord) {
  const map: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
  return map[String(getRisk(row))] ?? 0;
}

function userInitials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("") || "ک";
}

function matchesVerification(row: AnyRecord, value: string) {
  if (value === "all") return true;
  const isVerified = Boolean(row.verified ?? row.profileCompleted ?? row.phoneVerified ?? row.emailVerified);
  return value === "verified" ? isVerified : !isVerified;
}

function visibleContact(row: AnyRecord) {
  return row.phone ?? row.maskedPhone ?? row.email ?? "—";
}

function normalizeText(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function splitPersianList(value: string) {
  return value.split(/[،,\n]/).map((item) => item.trim()).filter(Boolean);
}

function formPayload(form: UserForm) {
  return {
    ...form,
    tags: splitPersianList(form.tagsText),
    badges: splitPersianList(form.badgesText),
  };
}

export function UserAdminClient() {
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [verified, setVerified] = useState("all");
  const [risk, setRisk] = useState("all");
  const [provisionedFilter, setProvisionedFilter] = useState("all");
  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const [sort, setSort] = useState("newest");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit" | null>(null);
  const [selectedUser, setSelectedUser] = useState<AnyRecord | null>(null);
  const [form, setForm] = useState<UserForm>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<AnyRecord | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [message, setMessage] = useState<ToastMessage>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "50", q: debouncedQuery, provisionalFilter: provisionedFilter });
      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "خطا در دریافت کاربران");
      setRows(json.data ?? []);
      setTotal(Number(json.total ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedQuery, provisionedFilter]);

  useEffect(() => scheduleEffectTask(load), [load]);

  const filtered = useMemo(() => {
    const term = normalizeText(debouncedQuery);
    const result = rows.filter((row) => {
      const haystack = [row.id, row.name, row.displayName, row.username, row.title, row.phone, row.maskedPhone, row.email, row.city, row.province, row.nationalCode, row.status, row.internalNote, row.tags, row.badges].filter(Boolean).join(" ").toLowerCase();
      const okQuery = !term || haystack.includes(term);
      const okStatus = status === "all" || String(getStatus(row)) === status;
      const okVerified = matchesVerification(row, verified);
      const okRisk = risk === "all" || String(getRisk(row)) === risk;
      const okProvisioned = true;
      return okQuery && okStatus && okVerified && okRisk && okProvisioned;
    });

    return [...result].sort((a, b) => {
      if (sort === "risk") return riskScore(b) - riskScore(a);
      if (sort === "credit") return asNumber(b.credit) - asNumber(a.credit);
      if (sort === "comments") return asNumber(b.stats?.comments) - asNumber(a.stats?.comments);
      if (sort === "last_activity") return String(b.lastLoginAt ?? b.updatedAt ?? "").localeCompare(String(a.lastLoginAt ?? a.updatedAt ?? ""));
      return String(b.createdAt ?? b.joinedAt ?? "").localeCompare(String(a.createdAt ?? a.joinedAt ?? ""));
    });
  }, [rows, debouncedQuery, status, verified, risk, sort, provisionedFilter]);

  const activeCount = rows.filter((row) => getStatus(row) === "active").length;
  const lockedCount = rows.filter((row) => ["limited", "suspended", "banned", "removed"].includes(getStatus(row))).length;
  const reviewCount = rows.filter((row) => ["needs_review", "pending_review"].includes(getStatus(row)) || String(row.kycStatus ?? "") === "pending").length;
  const highRiskCount = rows.filter((row) => ["critical", "high"].includes(getRisk(row))).length;

  function openCreate() {
    setSelectedUser(null);
    setForm(emptyForm());
    setDrawerMode("create");
  }

  function openEdit(row: AnyRecord) {
    setSelectedUser(row);
    setForm(userToForm(row));
    setDrawerMode("edit");
  }

  function updateRestriction(value: string) {
    setForm((current) => ({
      ...current,
      restrictions: current.restrictions.includes(value)
        ? current.restrictions.filter((item) => item !== value)
        : [...current.restrictions, value],
    }));
  }

  async function saveUser() {
    if (saving || avatarUploading) return;
    if (!form.name.trim() && !form.displayName.trim()) {
      setMessage({ type: "warning", text: "نام کاربر الزامی است." });
      return;
    }
    setSaving(true);
    try {
      const isEdit = drawerMode === "edit" && selectedUser?.id;
      const id = encodeURIComponent(String(selectedUser?.id ?? ""));
      const res = await fetch(isEdit ? `/api/admin/users/${id}` : "/api/admin/users", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formPayload(form), provisionedByAdmin: isEdit ? form.provisionedByAdmin : form.provisionedByAdmin || (!form.phone.trim() && !form.email.trim()) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? "ذخیره کاربر ناموفق بود");
      const pendingApproval = Boolean(json?.data?.pendingApproval);
      setMessage({
        type: pendingApproval ? "warning" : "ok",
        text: json?.message ?? (pendingApproval ? "تغییر حساس برای تأیید ادمین دوم ثبت شد." : isEdit ? "کاربر ویرایش شد." : "کاربر ثبت شد."),
      });
      if (!pendingApproval) {
        setDrawerMode(null);
        setSelectedUser(null);
        setForm(emptyForm());
        await load();
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ذخیره کاربر ناموفق بود" });
    } finally {
      setSaving(false);
    }
  }

  function openDeleteUser(target: AnyRecord) {
    setDeleteError("");
    setMessage(null);
    setDeleteTarget(target);
  }

  function closeDeleteUser() {
    if (saving) return;
    setDeleteTarget(null);
    setDeleteError("");
  }

  async function deleteUser(target: AnyRecord, reason: string) {
    if (saving) return;
    setDeleteError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(String(target.id))}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "soft", reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json?.error ?? "حذف کاربر ناموفق بود") + (json?.request_id ? " (شناسه پیگیری: " + json.request_id + ")" : ""));
      const pendingApproval = Boolean(json?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: json?.message ?? (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "عملیات حذف انجام شد.") });
      setDeleteTarget(null);
      setDeleteError("");
      await load();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "حذف کاربر ناموفق بود");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="کاربران"
        description="مدیریت حساب‌های واقعی کاربران؛ همه کاربران می‌توانند محصول، نیاز و همراهی ایجاد کنند و نوع حساب جداگانه‌ای به نام سازنده وجود ندارد."
        badge="Users"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={load}><RefreshCw className="h-4 w-4" />به‌روزرسانی</Button>
            <Button onClick={() => openCreate()}><Plus className="h-4 w-4" />کاربر جدید</Button>
          </div>
        }
      />
      <PermissionNotice />
      <AdminToast message={message} onClose={() => setMessage(null)} />

      <CompactUserStats total={total} active={activeCount} review={reviewCount} locked={lockedCount + highRiskCount} />

      <Card className="overflow-visible">
        <div className="border-b border-slate-100 bg-white p-4">
          <label className="relative block min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="جست‌وجو بر اساس نام، موبایل، ایمیل، شهر یا شناسه…" className="admin-search-input" />
          </label>
        </div>
        <div className="bg-slate-50/70 p-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <FilterSelect label="وضعیت" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
            <FilterSelect label="تأیید" value={verified} onChange={setVerified} options={VERIFICATION_OPTIONS} />
            <FilterSelect label="ریسک" value={risk} onChange={setRisk} options={RISK_OPTIONS} />
            <FilterSelect label="منبع / تحویل پروفایل" value={provisionedFilter} onChange={(value) => { setProvisionedFilter(value); setPage(1); }} options={[{value:"all",label:"همه کاربران"},{value:"admin",label:"ثبت‌شده توسط ادمین"},{value:"unclaimed",label:"تحویل‌داده‌نشده"}]} />
            <FilterSelect label="مرتب‌سازی" value={sort} onChange={setSort} options={SORT_OPTIONS} />
            <Button variant="secondary" className="self-end" onClick={() => { setQuery(""); setStatus("all"); setVerified("all"); setRisk("all"); setProvisionedFilter("all"); setPage(1); setSort("newest"); }}>پاک‌کردن</Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-black text-slate-500">
            <Badge tone="violet">{filtered.length} نتیجه</Badge>
            <span>اکشن‌ها: مشاهده، ویرایش، حذف</span>
          </div>
        </div>
      </Card>

      {loading ? <Card className="p-10 text-center text-sm font-black text-slate-400">در حال دریافت کاربران…</Card> : null}
      {error ? <Card className="border-rose-100 bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</Card> : null}
      {!loading && !error ? <UsersTable rows={filtered} onEdit={openEdit} onDelete={openDeleteUser} /> : null}
      {total > 50 ? <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-white p-3 text-xs font-black text-slate-700"><Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((v) => Math.max(1, v - 1))}>صفحه قبل</Button><span>صفحه {page} از {Math.ceil(total / 50)}</span><Button variant="secondary" disabled={page * 50 >= total || loading} onClick={() => setPage((v) => v + 1)}>صفحه بعد</Button></div> : null}

      {drawerMode ? <UserDrawer mode={drawerMode} form={form} saving={saving || avatarUploading} onAvatarBusyChange={setAvatarUploading} onChange={setForm} onToggleRestriction={updateRestriction} onClose={() => setDrawerMode(null)} onSave={saveUser} /> : null}
      {deleteTarget ? <DeleteUserDialog user={deleteTarget} saving={saving} error={deleteError} onClose={closeDeleteUser} onDelete={deleteUser} /> : null}
    </div>
  );
}

function CompactUserStats({ total, active, review, locked }: { total: number; active: number; review: number; locked: number }) {
  const items = [
    { label: "کل کاربران", value: total, icon: Users, tone: "text-violet-700 bg-violet-50 ring-violet-100" },
    { label: "فعال", value: active, icon: CheckCircle2, tone: "text-emerald-700 bg-emerald-50 ring-emerald-100" },
    { label: "نیازمند بررسی", value: review, icon: Clock3, tone: review ? "text-amber-700 bg-amber-50 ring-amber-100" : "text-slate-700 bg-slate-50 ring-slate-100" },
    { label: "حساس/محدود", value: locked, icon: ShieldAlert, tone: locked ? "text-rose-700 bg-rose-50 ring-rose-100" : "text-slate-700 bg-slate-50 ring-slate-100" },
  ];
  return (
    <Card className="p-3">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50/70 px-4 py-3 ring-1 ring-slate-100">
              <div>
                <p className="text-xs font-black text-slate-500">{item.label}</p>
                <p className="mt-1 text-xl font-black text-slate-950">{item.value}</p>
              </div>
              <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl ring-1", item.tone)}><Icon className="h-5 w-5" /></div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function UsersTable({ rows, onEdit, onDelete }: { rows: AnyRecord[]; onEdit: (row: AnyRecord) => void; onDelete: (row: AnyRecord) => void }) {
  if (!rows.length) return <Card className="p-10 text-center text-sm font-black text-slate-500">کاربری با این فیلترها پیدا نشد.</Card>;
  return (
    <Card className="overflow-hidden">
      <div className="hidden border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs font-black text-slate-400 xl:grid xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.95fr)_minmax(0,.95fr)_150px]">
        <span>کاربر</span><span>وضعیت و تأیید</span><span>ریسک و اعتماد</span><span className="text-left">عملیات</span>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((user) => <UserTableRow key={String(user.id)} user={user} onEdit={onEdit} onDelete={onDelete} />)}
      </div>
    </Card>
  );
}

function UserTableRow({ user, onEdit, onDelete }: { user: AnyRecord; onEdit: (row: AnyRecord) => void; onDelete: (row: AnyRecord) => void }) {
  const status = getStatus(user);
  const name = String(user.name ?? user.title ?? "بدون نام");
  const restrictions = Array.isArray(user.restrictions) ? user.restrictions : [];
  return (
    <div className="grid gap-4 p-4 transition hover:bg-violet-50/35 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,.95fr)_minmax(0,.95fr)_150px] xl:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">{String(user.avatarUrl ?? user.avatar ?? "").trim() ? <ResilientImage src={String(user.avatarUrl ?? user.avatar)} alt={name} className="h-full w-full object-cover" fallback={<span className="text-sm font-black">{userInitials(name)}</span>} /> : <span className="text-sm font-black">{userInitials(name)}</span>}</div>
        <div className="min-w-0">
          <Link href={`/admin/users/${encodeURIComponent(String(user.id))}`} className="block truncate text-sm font-black text-slate-950 hover:text-violet-700">{name}</Link>
          <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold text-slate-500">
            <AdminUserIdTooltip userId={String(user.id)} knownName={String(user.name || user.displayName || user.username || "")} className="truncate" />
            <span>·</span>
            <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{visibleContact(user)}</span>
            {user.email ? <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{String(user.email)}</span> : null}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5"><StatusBadge status={status} />{Boolean(user.verified ?? user.profileCompleted) ? <Badge tone="emerald">تأییدشده</Badge> : <Badge tone="slate">تأییدنشده</Badge>}{user.provisionedByAdmin === true ? <Badge tone="violet">ثبت‌شده توسط ادمین</Badge> : null}{user.provisionedByAdmin === true && user.claimStatus !== "handed_over" ? <Badge tone="amber">تحویل‌داده‌نشده</Badge> : null}</div>
      <div className="flex flex-wrap gap-1.5"><RiskBadge risk={getRisk(user)} />{restrictions.length ? <Badge tone="amber">{restrictions.length} محدودیت</Badge> : <Badge tone="emerald">بدون محدودیت</Badge>}<Badge tone="slate">اعتبار هدیه {formatMoney(asNumber(user.credit))}</Badge></div>
      <div className="flex flex-wrap justify-end gap-2">
        <Link href={`/admin/users/${encodeURIComponent(String(user.id))}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition hover:bg-slate-200" aria-label="جزئیات کاربر"><Eye className="h-4 w-4" /></Link>
        <button type="button" onClick={() => onEdit(user)} className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition hover:bg-violet-800"><Edit3 className="h-4 w-4" />ویرایش</button>
        <button type="button" onClick={() => onDelete(user)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-100 transition hover:bg-rose-100" aria-label="حذف کاربر"><Trash2 className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

function UserDrawer({ mode, form, saving, onAvatarBusyChange, onChange, onToggleRestriction, onClose, onSave }: { mode: "create" | "edit"; form: UserForm; saving: boolean; onAvatarBusyChange: (busy: boolean) => void; onChange: Dispatch<SetStateAction<UserForm>>; onToggleRestriction: (value: string) => void; onClose: () => void; onSave: () => void }) {
  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-slate-950/45 p-3 backdrop-blur-sm" role="dialog" aria-modal="true">
      <button className="absolute inset-0" aria-label="بستن" onClick={onClose} />
      <Card className="relative flex h-full w-full max-w-4xl flex-col overflow-hidden shadow-2xl">
        <div className="h-1 bg-violet-700" />
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
          <div className="min-w-0">
            <p className="text-xs font-black text-violet-700">{mode === "create" ? "کاربر جدید" : "ویرایش کاربر"}</p>
            <h2 className="mt-1 truncate text-lg font-black text-slate-950">{mode === "create" ? "ساخت کاربر" : form.name || "ویرایش کاربر"}</h2>
            <div className="mt-2 flex flex-wrap gap-2"><StatusBadge status={form.status} /><RiskBadge risk={form.riskLevel} /></div>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-100 text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 admin-scrollbar">
          <UserFormFields form={form} onChange={onChange} onToggleRestriction={onToggleRestriction} onAvatarBusyChange={onAvatarBusyChange} mode={mode} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white p-4">
          <Button variant="secondary" onClick={onClose}>انصراف</Button>
          <Button onClick={onSave} disabled={saving}>{saving ? "در حال ذخیره…" : mode === "create" ? "ثبت کاربر" : "ذخیره تغییرات"}</Button>
        </div>
      </Card>
    </div>
  );
}

export function DeleteUserDialog({ user, saving, error = "", onClose, onDelete }: { user: AnyRecord; saving: boolean; error?: string; onClose: () => void; onDelete: (user: AnyRecord, reason: string) => void }) {
  const [reason, setReason] = useState("");
  const name = String(user.name ?? user.title ?? user.id);
  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center overflow-y-auto bg-slate-950/45 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="admin-user-delete-title">
      <button type="button" className="absolute inset-0" aria-label="بستن" onClick={onClose} disabled={saving} />
      <Card className="admin-scrollbar relative max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto shadow-2xl">
        <div className="h-1 bg-rose-600" />
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-700"><AlertTriangle className="h-6 w-6" /></div>
            <div className="min-w-0">
              <h2 id="admin-user-delete-title" className="text-lg font-black text-slate-950">حذف حساب کاربری</h2>
              <p className="mt-2 text-sm font-bold leading-7 text-slate-500">حساب «{name}» غیرفعال و از فهرست کاربران فعال حذف می‌شود. نشست‌ها لغو می‌شوند؛ سوابق مالی و Audit محفوظ می‌مانند.</p>
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-right text-amber-900">
            <p className="text-sm font-black">حذف امن و قابل حسابرسی</p>
            <p className="mt-1 text-xs font-bold leading-6">حساب به بایگانی منتقل می‌شود و قابل بازیابی است. حذف دائمی تنها با مجوز مدیر کل و پس از بررسی وابستگی‌ها مجاز است.</p>
          </div>
          <Field label="دلیل حذف (الزامی)"><textarea className="admin-textarea" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="دلیل حذف را حداقل در ۵ کاراکتر بنویس…" maxLength={1200} /></Field>
          {reason.trim().length < 5 ? <p className="mt-1 text-xs font-bold text-slate-500">برای فعال شدن دکمه حذف، دلیل را با حداقل ۵ کاراکتر وارد کن.</p> : null}
          {error ? (
            <div role="alert" className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-right text-xs font-bold leading-6 text-rose-800">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0"><strong className="block text-sm">علت انجام نشدن حذف</strong>{error}</div>
              </div>
              <p className="mt-2 font-semibold text-rose-700">حساب حذف نشده است. علت بالا را بررسی کن و در صورت رفع مشکل دوباره تلاش کن.</p>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>انصراف</Button>
          <Button variant="danger" disabled={saving || reason.trim().length < 5} onClick={() => onDelete(user, reason)}>
            <Trash2 className="h-4 w-4" />{saving ? "در حال حذف…" : "حذف و انتقال به بایگانی"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function UserFormFields({ form, onChange, onToggleRestriction, onAvatarBusyChange, mode = "edit" }: { form: UserForm; onChange: Dispatch<SetStateAction<UserForm>>; onToggleRestriction: (value: string) => void; onAvatarBusyChange?: (busy: boolean) => void; mode?: "create" | "edit" }) {
  const [activeTab, setActiveTab] = useState<UserFormTab>("basic");
  const tabs: Array<{ id: UserFormTab; label: string; icon: ReactNode }> = [
    { id: "basic", label: "اطلاعات اصلی", icon: <Fingerprint className="h-4 w-4" /> },
    { id: "access", label: "وضعیت و امنیت", icon: <UserCog className="h-4 w-4" /> },
    { id: "finance", label: "مالی و اعتماد", icon: <WalletCards className="h-4 w-4" /> },
    { id: "moderation", label: "محدودیت و یادداشت", icon: <ShieldAlert className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={cn("flex h-11 items-center justify-center gap-2 rounded-2xl text-xs font-black transition", activeTab === tab.id ? "bg-violet-700 text-white shadow-lg shadow-violet-100" : "bg-slate-50 text-slate-600 hover:bg-slate-100")}>
              {tab.icon}{tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "basic" ? (
        <FormSection title="اطلاعات اصلی کاربر" description={mode === "create" ? "می‌توان پروفایل فاقد اطلاعات تماس را بدون ایجاد امکان ورود ثبت کرد." : "اطلاعات تماس اختیاری‌اند و تغییر آن‌ها به معنی تحویل پروفایل یا تأیید هویت نیست."} icon={<UserCheck className="h-5 w-5" />}>
          {mode === "create" ? <label className="mb-4 flex cursor-pointer items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/60 p-4 text-sm font-black text-violet-900">
            <input type="checkbox" checked={form.provisionedByAdmin} onChange={(e) => onChange({ ...form, provisionedByAdmin: e.target.checked })} className="h-4 w-4 accent-violet-700" />
            ساخت پروفایل موقت بدون امکان ورود (حتی با اطلاعات تماس)
          </label> : form.provisionedByAdmin ? <div className="mb-4 flex flex-wrap gap-2"><Badge tone="violet">ثبت‌شده توسط ادمین</Badge><Badge tone={form.claimStatus === "handed_over" ? "emerald" : "amber"}>{form.claimStatus === "handed_over" ? "تحویل‌داده‌شده" : "تحویل‌داده‌نشده"}</Badge></div> : null}
          {mode === "create" && !form.phone.trim() && !form.email.trim() ? (
            <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold leading-7 text-emerald-900" role="status">
              شماره و ایمیل خالی هستند؛ با ثبت فرم، پروفایل موقتِ بدون امکان ورود به طور خودکار ساخته می‌شود. فقط نام را وارد کن. برای ساخت حساب دارای امکان ورود، شماره یا ایمیل معتبر درج کن.
            </div>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {mode === "create" ? <Field label="شناسه سفارشی / اختیاری"><input className="admin-input" value={form.id} onChange={(e) => onChange({ ...form, id: e.target.value })} placeholder="خالی بماند خودکار ساخته می‌شود" dir="ltr" /></Field> : <Field label="شناسه کاربر"><input className="admin-input bg-slate-50" value={form.id} readOnly dir="ltr" /></Field>}
            <Field label="نام و نام خانوادگی"><input className="admin-input" value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} placeholder="مثلاً علی رضایی" /></Field>
            <Field label="نام نمایشی"><input className="admin-input" value={form.displayName} onChange={(e) => onChange({ ...form, displayName: e.target.value })} /></Field>
            <Field label="نام کاربری"><input className="admin-input" value={form.username} onChange={(e) => onChange({ ...form, username: e.target.value })} placeholder="username" dir="ltr" /></Field>
            <Field label="موبایل"><input className="admin-input" value={form.phone} onChange={(e) => onChange({ ...form, phone: e.target.value })} placeholder="0912…" dir="ltr" /></Field>
            <Field label="ایمیل"><input className="admin-input" value={form.email} onChange={(e) => onChange({ ...form, email: e.target.value })} placeholder="user@example.com" dir="ltr" /></Field>
            <Field label="کد ملی"><input className="admin-input" value={form.nationalCode} onChange={(e) => onChange({ ...form, nationalCode: normalizeNationalCode(e.target.value).slice(0, 10) })} inputMode="numeric" maxLength={10} placeholder="۱۰ رقم و یکتا" dir="ltr" /></Field>
            <Field label="تاریخ تولد"><input className="admin-input" value={form.birthDate} onChange={(e) => onChange({ ...form, birthDate: e.target.value })} placeholder="۱۳۷۸/۰۴/۲۱" /></Field>
            <FilterSelect label="جنسیت" value={form.gender} onChange={(value) => onChange({ ...form, gender: value })} options={[{ value: "not_set", label: "ثبت نشده" }, { value: "male", label: "مرد" }, { value: "female", label: "زن" }, { value: "other", label: "سایر" }]} />
            <Field label="استان"><input className="admin-input" value={form.province} onChange={(e) => onChange({ ...form, province: e.target.value })} /></Field>
            <Field label="شهر"><input className="admin-input" value={form.city} onChange={(e) => onChange({ ...form, city: e.target.value })} /></Field>
            <Field label="کد پستی"><input className="admin-input" value={form.postalCode} onChange={(e) => onChange({ ...form, postalCode: e.target.value })} dir="ltr" /></Field>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="آدرس"><input className="admin-input" value={form.address} onChange={(e) => onChange({ ...form, address: e.target.value })} /></Field>
            <AdminAvatarUploadField value={form.avatarUrl} ownerId={mode === "edit" ? form.id : undefined} onBusyChange={onAvatarBusyChange} onChange={(avatarUrl) => onChange((current) => ({ ...current, avatarUrl }))} />
          </div>
          <Field label="بیو / توضیح پروفایل"><textarea className="admin-textarea" value={form.bio} onChange={(e) => onChange({ ...form, bio: e.target.value })} /></Field>
        </FormSection>
      ) : null}

      {activeTab === "access" ? (
        <FormSection
          title="وضعیت و امنیت"
          description="این بخش وضعیت و محدودیت‌های حساب کاربری را مدیریت می‌کند؛ مجوزهای پنل مدیریت فقط از حساب‌های مستقل ادمین اعمال می‌شوند."
          icon={<UserCog className="h-5 w-5" />}
        >
          <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
            <p className="text-xs font-black text-violet-900">دسترسی مدیریتی از این پرونده قابل اعطا نیست.</p>
            <p className="mt-1 text-[11px] font-bold leading-6 text-violet-800/80">
              برای ساخت یا تغییر نقش مدیریتی، از بخش ادمین‌ها استفاده کن. نقش ادمین و مالک سیستم به رکورد کاربر عادی وابسته نیست.
            </p>
            <Link href="/admin/admins" className="mt-2 inline-flex text-xs font-black text-violet-700 hover:text-violet-900">
              مدیریت ادمین‌ها
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <FilterSelect label="وضعیت حساب" value={form.status} onChange={(value) => onChange({ ...form, status: value })} options={STATUS_OPTIONS.filter((item) => item.value !== "all")} />
            <FilterSelect label="سطح ریسک" value={form.riskLevel} onChange={(value) => onChange({ ...form, riskLevel: value })} options={RISK_OPTIONS.filter((item) => item.value !== "all")} />
            <FilterSelect label="وضعیت احراز" value={form.kycStatus} onChange={(value) => onChange({ ...form, kycStatus: value })} options={KYC_OPTIONS} />
            <Field label="مسدودی ورود تا"><input className="admin-input" value={form.loginBlockedUntil} onChange={(e) => onChange({ ...form, loginBlockedUntil: e.target.value })} placeholder="مثلاً ۱۴۰۳/۱۲/۲۰" /></Field>
          </div>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
            <Toggle checked={form.phoneVerified} onChange={(checked) => onChange({ ...form, phoneVerified: checked })} label="موبایل تایید شده" />
            <Toggle checked={form.emailVerified} onChange={(checked) => onChange({ ...form, emailVerified: checked })} label="ایمیل تایید شده" />
            <Toggle checked={form.verified} onChange={(checked) => onChange({ ...form, verified: checked })} label="پروفایل تایید شده" />
          </div>
        </FormSection>
      ) : null}

      {activeTab === "finance" ? (
        <FormSection title="مالی، اعتماد و رشد" description="اطلاعات پشتیبانی و تصمیم‌گیری عملیاتی کاربر." icon={<WalletCards className="h-5 w-5" />}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-3">
              <p className="text-xs font-black text-slate-500">اعتبار هدیه کیف پول</p>
              <p className="mt-2 text-base font-black text-violet-700">{formatMoney(asNumber(form.credit))}</p>
              <p className="mt-2 text-[11px] font-bold leading-5 text-slate-500">برای افزایش یا کاهش، از عملیات «تنظیم اعتبار هدیه کیف پول» در صفحه جزئیات کاربر استفاده کن تا اعلان و Audit هم ثبت شود.</p>
              {form.id ? <Link href={`/admin/users/${encodeURIComponent(form.id)}`} className="mt-2 inline-flex text-xs font-black text-violet-700 hover:text-violet-900">رفتن به صفحه عملیات کاربر</Link> : null}
            </div>
            <Field label="امتیاز اعتماد"><input className="admin-input" value={form.trustScore} onChange={(e) => onChange({ ...form, trustScore: e.target.value })} inputMode="numeric" /></Field>
            <Field label="Segment"><input className="admin-input" value={form.segment} onChange={(e) => onChange({ ...form, segment: e.target.value })} /></Field>
            <Field label="منبع جذب"><input className="admin-input" value={form.source} onChange={(e) => onChange({ ...form, source: e.target.value })} /></Field>
            <Field label="کد معرفی"><input className="admin-input" value={form.referralCode} onChange={(e) => onChange({ ...form, referralCode: e.target.value })} dir="ltr" /></Field>
            <Field label="تگ‌ها"><input className="admin-input" value={form.tagsText} onChange={(e) => onChange({ ...form, tagsText: e.target.value })} placeholder="VIP، مشکوک، تستر" /></Field>
            <Field label="نشان‌ها"><input className="admin-input" value={form.badgesText} onChange={(e) => onChange({ ...form, badgesText: e.target.value })} placeholder="حامی، کاربر تأییدشده" /></Field>
          </div>
        </FormSection>
      ) : null}

      {activeTab === "moderation" ? (
        <FormSection title="محدودیت‌ها و یادداشت داخلی" description="برای هر محدودیت یا تغییر وضعیت مهم، دلیل قابل پیگیری ثبت شود." icon={<ShieldAlert className="h-5 w-5" />}>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {RESTRICTION_OPTIONS.map((item) => {
              const checked = form.restrictions.includes(item.value);
              return <button key={item.value} type="button" onClick={() => onToggleRestriction(item.value)} className={cn("rounded-2xl border p-3 text-right text-xs font-black transition", checked ? "border-amber-200 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>{checked ? "✓ " : ""}{item.label}</button>;
            })}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="دلیل محدودیت/تغییر وضعیت"><textarea className="admin-textarea" value={form.restrictionReason} onChange={(e) => onChange({ ...form, restrictionReason: e.target.value })} placeholder="دلیل قابل Audit…" /></Field>
            <Field label="یادداشت داخلی ادمین"><textarea className="admin-textarea" value={form.internalNote} onChange={(e) => onChange({ ...form, internalNote: e.target.value })} placeholder="فقط در پنل ادمین نمایش داده می‌شود." /></Field>
          </div>
        </FormSection>
      ) : null}
    </div>
  );
}

function FormSection({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-visible rounded-[1.35rem] border border-slate-200 bg-white">
      <div className="flex items-start gap-3 border-b border-slate-100 bg-slate-50/70 p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">{icon}</div>
        <div><p className="text-sm font-black text-slate-950">{title}</p>{description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}</div>
      </div>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, className = "" }: { checked: boolean; onChange: (checked: boolean) => void; label: string; className?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className={cn("flex h-12 items-center justify-between gap-3 rounded-2xl border px-3 text-right text-xs font-black transition", checked ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50", className)}>
      <span>{label}</span>
      <span className={cn("relative h-6 w-11 rounded-full transition", checked ? "bg-emerald-500" : "bg-slate-300")}><span className={cn("absolute top-1 h-4 w-4 rounded-full bg-white transition", checked ? "left-1" : "left-6")} /></span>
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-black text-slate-500">{label}</span>{children}</label>;
}
