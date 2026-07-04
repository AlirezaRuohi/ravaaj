"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronDown,
  Gift,
  Heart,
  Info,
  ShieldCheck,
  Send,
  Rocket,
  type LucideIcon,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

// ─── Types ─────────────────────────────────────────────────────────────────

type FundingModel = "all-or-nothing" | "keep-what-you-raise";
// مدل سازگار با سند MVP: فقط پاداش مصرفی / پیش‌دسترسی / پیش‌فروش — بدون ادبیات سرمایه‌گذاری
type CampaignType = "pre-access" | "pre-order" | "reward";

interface Reward {
  id: number;
  title: string;
  minAmount: string;
  description: string;
  limit: string;
}

interface CampaignForm {
  // معرفی همراهی (هم‌تراز با صفحه جزئیات همراهی)
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  stage: string;
  gift: string;
  coverImageUrl: string;
  coverImageName: string;
  productId: string;
  campaignType: CampaignType;
  fundingModel: FundingModel;
  goalAmount: string;
  minPledge: string;
  durationDays: string;
  pitch: string;
  whyNow: string;
  risks: string;
  rewards: Reward[];
  bankAccountIban: string;
  agreeTerms: boolean;
}

const INITIAL: CampaignForm = {
  title: "",
  slug: "",
  subtitle: "",
  category: "",
  stage: "نمونه اولیه",
  gift: "",
  coverImageUrl: "",
  coverImageName: "",
  productId: "",
  campaignType: "pre-access",
  fundingModel: "all-or-nothing",
  goalAmount: "",
  minPledge: "",
  durationDays: "30",
  pitch: "",
  whyNow: "",
  risks: "",
  rewards: [],
  bankAccountIban: "",
  agreeTerms: false,
};

const CAMPAIGN_TYPES: {
  key: CampaignType;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    key: "pre-access",
    label: "پیش‌دسترسی / Founder Pass",
    description: "حامیان زودتر از بقیه به نسخه‌ی اولیه یا بتای محصول دسترسی پیدا می‌کنند",
    icon: Rocket,
  },
  {
    key: "pre-order",
    label: "پیش‌فروش محصول",
    description: "کاربران محصول را پیش‌خرید می‌کنند و پس از تولید دریافت می‌کنند",
    icon: CalendarCheck,
  },
  {
    key: "reward",
    label: "پاداش مصرفی",
    description: "حامیان در ازای حمایت، پاداش مصرفی مثل تخفیف، اعتبار خرید یا نسخه ویژه می‌گیرند",
    icon: Heart,
  },
];

const FUNDING_MODELS: {
  key: FundingModel;
  label: string;
  description: string;
}[] = [
  {
    key: "all-or-nothing",
    label: "همه یا هیچ",
    description: "اگر کمپین به حد نصاب نرسد، پرداخت‌ها به حامیان بازگردانده می‌شود",
  },
  {
    key: "keep-what-you-raise",
    label: "هر مقداری که جمع شد",
    description: "صرف‌نظر از رسیدن به حد نصاب، مبلغ جمع‌شده پس از تأیید رواج تسویه می‌شود",
  },
];

// ─── Shared UI ─────────────────────────────────────────────────────────────

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-bold text-[#18133D] mb-1.5">
      {children}
      {required && <span className="text-rose-500 mr-1">*</span>}
    </label>
  );
}

function FieldHint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-slate-400 mt-1">{children}</p>;
}

function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
      <h3 className="text-base font-black text-[#18133D]">{title}</h3>
      {children}
    </div>
  );
}

function AmountInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
        placeholder={placeholder}
        className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 pl-14 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
        dir="rtl"
      />
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
        تومان
      </span>
    </div>
  );
}

// ─── Rewards Manager ────────────────────────────────────────────────────────

function RewardsManager({
  rewards,
  setRewards,
}: {
  rewards: Reward[];
  setRewards: (r: Reward[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Omit<Reward, "id">>({
    title: "",
    minAmount: "",
    description: "",
    limit: "",
  });

  function saveReward() {
    if (!draft.title || !draft.minAmount) return;
    setRewards([...rewards, { ...draft, id: Date.now() }]);
    setDraft({ title: "", minAmount: "", description: "", limit: "" });
    setAdding(false);
  }

  return (
    <div className="space-y-3">
      {rewards.length > 0 && (
        <div className="space-y-2">
          {rewards.map((r) => (
            <div
              key={r.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <div>
                <p className="text-sm font-bold text-[#18133D]">{r.title}</p>
                <p className="text-xs text-slate-500">
                  حداقل{" "}
                  {Number(r.minAmount).toLocaleString("fa-IR")} تومان
                  {r.limit ? ` — ${r.limit} عدد` : ""}
                </p>
                {r.description && (
                  <p className="text-xs text-slate-600 mt-1">{r.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRewards(rewards.filter((x) => x.id !== r.id))}
                className="text-slate-400 hover:text-rose-500 shrink-0"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {adding ? (
        <div className="rounded-xl border-2 border-violet-200 bg-violet-50 p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required>عنوان هدیه</FieldLabel>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="مثلاً: دسترسی زودهنگام"
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
              />
            </div>
            <div>
              <FieldLabel required>حداقل مبلغ (تومان)</FieldLabel>
              <AmountInput
                value={draft.minAmount}
                onChange={(v) => setDraft((d) => ({ ...d, minAmount: v }))}
                placeholder="۵۰۰۰۰"
              />
            </div>
          </div>
          <div>
            <FieldLabel>توضیح هدیه</FieldLabel>
            <input
              type="text"
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              placeholder="حامی چه چیزی دریافت می‌کند؟"
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
            />
          </div>
          <div>
            <FieldLabel>محدودیت تعداد (اختیاری)</FieldLabel>
            <input
              type="text"
              inputMode="numeric"
              value={draft.limit}
              onChange={(e) => setDraft((d) => ({ ...d, limit: e.target.value.replace(/\D/g, "") }))}
              placeholder="مثلاً ۵۰ (خالی = بی‌محدودیت)"
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveReward}
              disabled={!draft.title || !draft.minAmount}
              className="flex-1 py-2 rounded-xl bg-[#35108E] text-white text-sm font-bold hover:bg-[#18133D] disabled:opacity-40 transition-colors"
            >
              ذخیره هدیه
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50"
            >
              انصراف
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-violet-200 py-3 text-sm text-[#35108E] font-bold hover:bg-violet-50 transition-colors"
        >
          <Gift size={16} />
          افزودن هدیه همراهی
        </button>
      )}
    </div>
  );
}

// ─── Reusable Form ─────────────────────────────────────────────────────────

/**
 * فرم درخواست ساخت کمپین همراهی.
 * مدل مالی سازگار با سند MVP رواج: پاداش مصرفی / پیش‌دسترسی، بدون ادبیات سرمایه‌گذاری.
 */
export default function CampaignSubmitForm({ embedded = false }: { embedded?: boolean }) {
  const [form, setForm] = useState<CampaignForm>(INITIAL);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function isValid() {
    return !!(
      form.title.trim() &&
      form.campaignType &&
      form.goalAmount &&
      form.durationDays &&
      form.pitch.length >= 30 &&
      form.bankAccountIban &&
      form.agreeTerms
    );
  }

  async function handleSubmit() {
    if (!isValid()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: form.title.trim(),
          slug: form.slug || undefined,
          subtitle: form.subtitle || undefined,
          summary: form.subtitle || form.whyNow || undefined,
          description: form.pitch,
          category: form.category || undefined,
          stage: form.stage || undefined,
          gift: form.gift || form.rewards[0]?.title || undefined,
          image: form.coverImageUrl || undefined,
          durationDays: Number((form.durationDays || "").replace(/\D/g, "")) || undefined,
          type: "hamrahi",
          campaignType: form.campaignType,
          targetAmount: Number((form.goalAmount || "").replace(/\D/g, "")) || undefined,
          refundPolicy: form.risks || undefined,
          whyNow: form.whyNow || undefined,
          rewards: form.rewards,
          productId: form.productId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "ثبت همراهی ناموفق بود.");
        return;
      }
      showDashboardToast({ type: "success", title: "همراهی ثبت شد", description: "همراهی برای بررسی و انتشار ثبت شد." });
      setSubmitted(true);
    } catch {
      setError("ثبت همراهی ناموفق بود. اتصال اینترنت را بررسی کن.");
    } finally {
      setLoading(false);
    }
  }

  // ── Success state ────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className={embedded ? "w-full" : "min-h-screen bg-[#f9f7fe] flex items-center justify-center px-4 py-20"}>
        <div className="max-w-md w-full mx-auto text-center space-y-6" dir="rtl">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
            <Check size={36} className="text-emerald-600" />
          </div>
          <h1 className="text-2xl font-black text-[#18133D]">درخواست همراهی ارسال شد!</h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            تیم رواج درخواست شما را بررسی می‌کند. معمولاً ظرف ۳ تا ۵ روز کاری پاسخ دریافت
            می‌کنید. در صورت تأیید، کمپین همراهی شما منتشر می‌شود.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/me?view=campaigns"
              className="px-6 py-3 rounded-2xl bg-[#35108E] text-white font-bold text-sm hover:bg-[#18133D] transition-colors"
            >
              کمپین‌های من
            </Link>
            <Link
              href="/hamrahi"
              className="px-6 py-3 rounded-2xl border-2 border-[#35108E] text-[#35108E] font-bold text-sm hover:bg-violet-50 transition-colors"
            >
              مشاهده همراهی‌ها
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Form ─────────────────────────────────────────────────────────────────
  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-[#f9f7fe] py-10 px-4"}>
      <div className="max-w-2xl mx-auto" dir="rtl">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/me?view=campaigns"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#35108E] mb-4"
          >
            <ArrowRight size={16} />
            بازگشت به کمپین‌های من
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-[#18133D]">
            درخواست ساخت همراهی
          </h1>
          <p className="text-slate-500 text-sm mt-1.5 leading-relaxed">
            همراهی (کمپین) ابزاری برای جمع‌آوری حمایت اولیه از کاربران رواج برای محصول ایرانی تو
            است.
          </p>
        </div>

        {/* بنر شفاف‌سازی حقوقی — الزامی طبق سند MVP */}
        <div className="mb-5 flex items-start gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50 p-4" dir="rtl">
          <ShieldCheck size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 leading-relaxed">
            همراهی در رواج <b>سرمایه‌گذاری نیست</b> و هیچ سود، سهم یا بازده مالی ایجاد نمی‌کند.
            حامی فقط یک پاداش مصرفی مشخص (پیش‌دسترسی، تخفیف، اعتبار خرید یا نسخه ویژه) دریافت
            می‌کند. استفاده از ادبیات سود/سهم/تضمین مجاز نیست.
          </p>
        </div>

        <div className="space-y-5">
          {/* معرفی همراهی — هم‌تراز با صفحه جزئیات همراهی */}
          <SectionCard title="معرفی همراهی">
            <div>
              <FieldLabel required>عنوان همراهی</FieldLabel>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="مثلاً: پنل مدیریت سفارش فروشگاه‌های اینستاگرامی"
                maxLength={120}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
            </div>

            <SlugField name={form.title} value={form.slug} onChange={(s) => setForm((f) => ({ ...f, slug: s }))} segment="hamrahi" />

            <div>
              <FieldLabel>زیرعنوان کوتاه</FieldLabel>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                placeholder="یک خط کوتاه که زیر عنوان دیده می‌شود"
                maxLength={120}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>دسته‌بندی</FieldLabel>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="مثلاً: فروشگاه، آموزش، خدمات"
                  className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
                />
              </div>
              <div>
                <FieldLabel>مرحله ساخت</FieldLabel>
                <div className="relative">
                  <select
                    value={form.stage}
                    onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value }))}
                    className="w-full appearance-none rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] focus:border-[#35108E] focus:outline-none transition-colors cursor-pointer"
                  >
                    {["ایده", "نمونه اولیه", "دموی آماده", "بتا", "در حال ساخت"].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
            </div>

            <div>
              <FieldLabel>هدیه‌ی اصلی همراهی</FieldLabel>
              <input
                type="text"
                value={form.gift}
                onChange={(e) => setForm((f) => ({ ...f, gift: e.target.value }))}
                placeholder="مثلاً: ۳ ماه استفاده رایگان پس از انتشار"
                maxLength={120}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
              <FieldHint>اگر خالی بگذاری، از عنوان اولین هدیه‌ی پایین فرم استفاده می‌شود.</FieldHint>
            </div>

            <div>
              <FieldLabel>لینک تصویر کاور</FieldLabel>
              <input
                type="url"
                value={form.coverImageUrl}
                onChange={(e) => setForm((f) => ({ ...f, coverImageUrl: e.target.value }))}
                placeholder="https://… یا /images/hamrahi/..."
                dir="ltr"
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-left text-sm focus:border-[#35108E] focus:outline-none transition-colors"
              />
              <FieldHint>تصویر کارت و بنر صفحهٔ همراهی از این لینک گرفته می‌شود.</FieldHint>
            </div>
          </SectionCard>

          {/* نوع کمپین */}
          <SectionCard title="نوع همراهی">
            <div className="grid gap-3">
              {CAMPAIGN_TYPES.map(({ key, label, description, icon: Icon }) => {
                const active = form.campaignType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, campaignType: key }))}
                    className={[
                      "flex items-start gap-4 rounded-xl border-2 p-4 text-right transition-all",
                      active
                        ? "border-[#35108E] bg-violet-50"
                        : "border-slate-200 bg-white hover:border-slate-300",
                    ].join(" ")}
                  >
                    <div
                      className={[
                        "w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                        active ? "bg-[#35108E] text-white" : "bg-slate-100 text-slate-500",
                      ].join(" ")}
                    >
                      <Icon size={16} />
                    </div>
                    <div>
                      <p
                        className={[
                          "text-sm font-bold",
                          active ? "text-[#35108E]" : "text-[#18133D]",
                        ].join(" ")}
                      >
                        {label}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {/* هدف مالی */}
          <SectionCard title="هدف مالی و بازه زمانی">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel required>هدف مالی (حد نصاب)</FieldLabel>
                <AmountInput
                  value={form.goalAmount}
                  onChange={(v) => setForm((f) => ({ ...f, goalAmount: v }))}
                  placeholder="مثلاً ۵۰۰۰۰۰۰۰"
                />
                <FieldHint>حداقل ۱ میلیون تومان</FieldHint>
              </div>
              <div>
                <FieldLabel required>حداقل مبلغ حمایت</FieldLabel>
                <AmountInput
                  value={form.minPledge}
                  onChange={(v) => setForm((f) => ({ ...f, minPledge: v }))}
                  placeholder="مثلاً ۵۰۰۰۰"
                />
              </div>
            </div>

            <div>
              <FieldLabel required>مدت زمان کمپین</FieldLabel>
              <div className="relative">
                <select
                  value={form.durationDays}
                  onChange={(e) => setForm((f) => ({ ...f, durationDays: e.target.value }))}
                  className="w-full appearance-none rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] focus:border-[#35108E] focus:outline-none"
                >
                  <option value="15">۱۵ روز</option>
                  <option value="30">۳۰ روز</option>
                  <option value="45">۴۵ روز</option>
                  <option value="60">۶۰ روز</option>
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            <div>
              <FieldLabel required>مدل تسویه</FieldLabel>
              <div className="grid gap-3">
                {FUNDING_MODELS.map(({ key, label, description }) => {
                  const active = form.fundingModel === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, fundingModel: key }))}
                      className={[
                        "flex items-start gap-3 rounded-xl border-2 p-3 text-right transition-all",
                        active
                          ? "border-[#35108E] bg-violet-50"
                          : "border-slate-200 bg-white hover:border-slate-300",
                      ].join(" ")}
                    >
                      <div
                        className={[
                          "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5",
                          active ? "border-[#35108E] bg-[#35108E]" : "border-slate-300",
                        ].join(" ")}
                      >
                        {active && <Check size={10} className="text-white" />}
                      </div>
                      <div>
                        <p
                          className={[
                            "text-sm font-bold",
                            active ? "text-[#35108E]" : "text-[#18133D]",
                          ].join(" ")}
                        >
                          {label}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </SectionCard>

          {/* Pitch */}
          <SectionCard title="معرفی کمپین">
            <div>
              <FieldLabel required>توضیح کمپین (Pitch)</FieldLabel>
              <div className="relative">
                <textarea
                  value={form.pitch}
                  onChange={(e) => setForm((f) => ({ ...f, pitch: e.target.value }))}
                  placeholder="چه چیزی می‌خواهی بسازی و حمایت اولیه چطور به کارت می‌آید؟ کاربران باید متقاعد شوند که همراهت شوند..."
                  rows={6}
                  maxLength={2000}
                  className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none resize-none"
                />
                <span className="absolute left-3 bottom-2 text-xs text-slate-400">
                  {form.pitch.length}/2000
                </span>
              </div>
            </div>

            <div>
              <FieldLabel>چرا الان؟ (اختیاری)</FieldLabel>
              <textarea
                value={form.whyNow}
                onChange={(e) => setForm((f) => ({ ...f, whyNow: e.target.value }))}
                placeholder="چه اتفاقی یا نیازی باعث شد الان این کمپین را راه‌اندازی کنی؟"
                rows={3}
                maxLength={600}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none resize-none"
              />
            </div>

            <div>
              <FieldLabel>ریسک‌ها و چالش‌ها (اختیاری)</FieldLabel>
              <textarea
                value={form.risks}
                onChange={(e) => setForm((f) => ({ ...f, risks: e.target.value }))}
                placeholder="چه ریسک‌هایی وجود دارد و چطور با آن‌ها کنار می‌آیی؟ صداقت اعتماد ایجاد می‌کند."
                rows={3}
                maxLength={600}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none resize-none"
              />
            </div>
          </SectionCard>

          {/* هدیه همراهی */}
          <SectionCard title="هدیه‌های همراهی (پاداش مصرفی — توصیه می‌شود)">
            <p className="text-xs text-slate-500 -mt-2">
              هدیه‌هایی تعریف کنید که حامیان با پرداخت مبلغ مشخص دریافت می‌کنند (تخفیف، اعتبار،
              دسترسی زودهنگام، نسخه ویژه)
            </p>
            <RewardsManager
              rewards={form.rewards}
              setRewards={(r) => setForm((f) => ({ ...f, rewards: r }))}
            />
          </SectionCard>

          {/* شبا */}
          <SectionCard title="اطلاعات حساب بانکی">
            <div>
              <FieldLabel required>شماره شبا</FieldLabel>
              <input
                type="text"
                value={form.bankAccountIban}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    bankAccountIban: e.target.value.replace(/\s/g, ""),
                  }))
                }
                placeholder="IR..."
                maxLength={26}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none font-mono tracking-wider"
                dir="ltr"
              />
              <FieldHint>تسویه پس از تحقق شرایط کمپین به این حساب انجام می‌شود</FieldHint>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-sky-50 border border-sky-200 p-4">
              <Info size={16} className="text-sky-600 shrink-0 mt-0.5" />
              <p className="text-xs text-sky-700">
                شبا باید به نام صاحب حساب رواج شما باشد. مدارک هویتی و قرارداد سازنده درخواست
                می‌شود.
              </p>
            </div>
          </SectionCard>

          {/* شرایط */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <label className="flex items-start gap-3 cursor-pointer">
              <div className="mt-0.5">
                <input
                  type="checkbox"
                  checked={form.agreeTerms}
                  onChange={(e) => setForm((f) => ({ ...f, agreeTerms: e.target.checked }))}
                  className="w-4 h-4 accent-[#35108E]"
                />
              </div>
              <p className="text-sm text-slate-600">
                با{" "}
                <Link href="/terms" className="text-[#35108E] font-bold hover:underline">
                  شرایط استفاده
                </Link>{" "}
                و{" "}
                <Link href="/privacy" className="text-[#35108E] font-bold hover:underline">
                  سیاست حریم خصوصی
                </Link>{" "}
                رواج موافقم و تأیید می‌کنم اطلاعات وارد‌شده صحیح است.
              </p>
            </label>
          </div>

          {/* Submit */}
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">
              {error}
            </div>
          ) : null}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isValid() || loading}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-[#35108E] text-white font-black text-base hover:bg-[#18133D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send size={18} />
            )}
            {loading ? "در حال ارسال..." : "ارسال درخواست همراهی"}
          </button>
        </div>
      </div>
    </div>
  );
}
