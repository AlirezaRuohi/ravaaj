"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Link2,
  ListChecks,
  Loader2,
  MessageSquare,
  Pencil,
  Save,
  Send,
  Sparkles,
  Tag,
  ThumbsUp,
  Upload,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  MEDIA_UPLOAD_RULES,
  UploadRulesDialog,
  mediaFileNameFromUrl,
  validateUploadFile,
  type UploadRule,
} from "@/components/media/UploadRulesDialog";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

async function uploadToServer(
  file: File,
  kind: "image" | "video" | "document",
  usage?: string,
): Promise<{ url: string; name: string }> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  if (usage) fd.append("usage", usage);

  const res = await fetch("/api/upload", {
    method: "POST",
    credentials: "include",
    body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "آپلود ناموفق بود.");
  return { url: data.url as string, name: data.name as string };
}

type ProductStage =
  | "ایده اولیه"
  | "در حال ساخت"
  | "نسخه آزمایشی"
  | "آماده عرضه";

type ProductCategory =
  | ""
  | "اپلیکیشن موبایل"
  | "وب‌سایت و SaaS"
  | "ابزار دیجیتال"
  | "محصول فیزیکی"
  | "خدمات"
  | "سخت‌افزار"
  | "آموزش و محتوا";

type PublishMode = "draft" | "review" | "scheduled";

interface ProductFormData {
  name: string;
  slug: string;
  category: ProductCategory;
  stage: ProductStage;
  tagline: string;
  shortDescription: string;
  description: string;
  tags: string[];
  badges: never[];
  relatedProducts: string[];
  features: string[];
  suitableFor: string[];
  website: string;
  demoUrl: string;
  platform: string;
  language: string;
  accessModel: string;
  launchAt: string;
  iconImageName: string;
  iconImageUrl: string;
  coverImageName: string;
  coverImageUrl: string;
  galleryNames: string[];
  galleryUrls: string[];
  videoUrl: string;
  videoFileUrl: string;
  documents: { name: string; url: string }[];
  contactMethods: string[];
  email: string;
  telegram: string;
  phone: string;
  purchaseUrl: string;
  price: string;
  priceNote: string;
  problem: string;
  solution: string;
  competitiveAdvantage: string;
  businessModel: string;
  targetMarkets: string;
  faq: string;
  relatedLinks: string;
  notes: string;
  allowVotes: boolean;
  allowDiscussions: boolean;
  allowSupport: boolean;
  publishMode: PublishMode;
  scheduledAt: string;
  acceptedTerms: boolean;
}

const INITIAL_FORM: ProductFormData = {
  name: "",
  slug: "",
  category: "",
  stage: "ایده اولیه",
  tagline: "",
  shortDescription: "",
  description: "",
  tags: [],
  badges: [],
  relatedProducts: [],
  features: [],
  suitableFor: [],
  website: "",
  demoUrl: "",
  platform: "",
  language: "",
  accessModel: "",
  launchAt: "",
  iconImageName: "",
  iconImageUrl: "",
  coverImageName: "",
  coverImageUrl: "",
  galleryNames: [],
  galleryUrls: [],
  videoUrl: "",
  videoFileUrl: "",
  documents: [],
  contactMethods: [],
  email: "",
  telegram: "",
  phone: "",
  purchaseUrl: "",
  price: "",
  priceNote: "",
  problem: "",
  solution: "",
  competitiveAdvantage: "",
  businessModel: "",
  targetMarkets: "",
  faq: "",
  relatedLinks: "",
  notes: "",
  allowVotes: true,
  allowDiscussions: true,
  allowSupport: false,
  publishMode: "review",
  scheduledAt: "",
  acceptedTerms: true,
};

const CATEGORIES: ProductCategory[] = [
  "اپلیکیشن موبایل",
  "وب‌سایت و SaaS",
  "ابزار دیجیتال",
  "محصول فیزیکی",
  "خدمات",
  "سخت‌افزار",
  "آموزش و محتوا",
];

const STAGES: ProductStage[] = [
  "ایده اولیه",
  "در حال ساخت",
  "نسخه آزمایشی",
  "آماده عرضه",
];

const ACCESS_MODELS = ["رایگان", "پرداخت یک‌باره", "اشتراک ماهانه", "فریمیوم", "سفارشی"];
const BUSINESS_MODELS = ["فروش مستقیم", "اشتراک", "فریمیوم", "کمیسیون", "تبلیغات", "درآمد هنوز مشخص نیست"];
const TARGET_MARKETS = ["ایران", "فارسی‌زبانان", "خاورمیانه", "بازار جهانی", "بازار محلی"];

const STEPS: { label: string; icon: LucideIcon }[] = [
  { label: "اطلاعات پایه", icon: Box },
  { label: "جزئیات", icon: ListChecks },
  { label: "رسانه", icon: ImageIcon },
  { label: "بازبینی و انتشار", icon: Send },
];

const DRAFT_STORAGE_KEY = "ravaj-product-submit-draft";
const PRODUCT_TAGLINE_MAX_LENGTH = 160;
const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 220;
const PRODUCT_DESCRIPTION_MAX_LENGTH = 2600;

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function normalizeText(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function buildDescription(form: ProductFormData) {
  const sections = [
    form.description.trim() ? `معرفی محصول:\n${form.description.trim()}` : "",
    form.problem.trim() ? `مسئله‌ای که حل می‌کند:\n${form.problem.trim()}` : "",
    form.solution.trim() ? `راه‌حل و ارزش پیشنهادی:\n${form.solution.trim()}` : "",
    form.competitiveAdvantage.trim() ? `مزیت رقابتی:\n${form.competitiveAdvantage.trim()}` : "",
    form.features.length ? `ویژگی‌های کلیدی:\n${form.features.map((feature) => `- ${feature}`).join("\n")}` : "",
    form.suitableFor.length ? `مخاطبان هدف:\n${form.suitableFor.map((item) => `- ${item}`).join("\n")}` : "",
    form.businessModel.trim() ? `مدل کسب‌وکار:\n${form.businessModel.trim()}` : "",
    form.targetMarkets.trim() ? `بازار هدف:\n${form.targetMarkets.trim()}` : "",
    form.faq.trim() ? `سؤالات متداول:\n${form.faq.trim()}` : "",
    form.notes.trim() ? `یادداشت تکمیلی:\n${form.notes.trim()}` : "",
  ].filter(Boolean);

  return sections.join("\n\n").slice(0, PRODUCT_DESCRIPTION_MAX_LENGTH);
}

function StepBar({ step }: { step: number }) {
  return (
    <nav className="mx-auto mb-7 w-full max-w-4xl" aria-label="مراحل ثبت محصول" dir="rtl">
      <ol className="grid grid-cols-4 items-start gap-1 sm:gap-3">
        {STEPS.map((item, index) => {
          const active = index === step;
          const done = index < step;
          const Icon = item.icon;
          return (
            <li key={item.label} className="relative flex flex-col items-center gap-2 text-center">
              {index < STEPS.length - 1 ? (
                <span
                  className={classNames(
                    "absolute right-1/2 top-5 z-0 hidden h-px w-full translate-x-1/2 sm:block",
                    index < step ? "bg-violet-500" : "bg-slate-200",
                  )}
                />
              ) : null}
              <span
                className={classNames(
                  "relative z-10 grid h-9 w-9 place-items-center rounded-full border text-xs font-black shadow-sm transition sm:h-11 sm:w-11 sm:text-sm",
                  active
                    ? "border-violet-500 bg-violet-600 text-white shadow-violet-200"
                    : done
                    ? "border-violet-500 bg-violet-50 text-violet-700"
                    : "border-slate-200 bg-white text-slate-400",
                )}
              >
                {done ? <Check className="h-4 w-4" /> : active ? index + 1 : <Icon className="h-4 w-4" />}
              </span>
              <span
                className={classNames(
                  "text-[10px] font-black leading-5 sm:text-xs",
                  active ? "text-violet-700" : done ? "text-slate-700" : "text-slate-400",
                )}
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="mb-2 block text-right text-xs font-black text-slate-800 sm:text-sm">
      {children}
      {required ? <span className="mr-1 text-rose-500">*</span> : null}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  type = "text",
  dir = "rtl",
  icon,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
  dir?: "rtl" | "ltr";
  icon?: ReactNode;
}) {
  return (
    <div className="relative">
      {icon ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span> : null}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className={classNames(
          "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100",
          icon ? "pr-10" : "",
        )}
        dir={dir}
      />
    </div>
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
        dir="rtl"
      />
      {maxLength ? (
        <span className="absolute bottom-3 left-4 text-[11px] font-bold text-slate-400">
          {value.length}/{maxLength}
        </span>
      ) : null}
    </div>
  );
}

function SelectInput({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 pl-10 text-sm font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
        dir="rtl"
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

function SectionCard({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[1.7rem] border border-slate-200/80 bg-white p-4 shadow-[0_18px_60px_rgba(15,23,42,0.05)] sm:p-6" dir="rtl">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="text-right">
          <h3 className="text-base font-black text-slate-950 sm:text-lg">{title}</h3>
          {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
        </div>
        {icon ? <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">{icon}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Chip({ children, onRemove }: { children: ReactNode; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 ring-1 ring-slate-200">
      {children}
      {onRemove ? (
        <button type="button" onClick={onRemove} className="group rounded-full text-slate-400 transition hover:text-rose-500" aria-label="حذف">
          <X className="h-3 w-3 transition-transform group-hover:rotate-90" />
        </button>
      ) : null}
    </span>
  );
}

function ToggleCard({
  title,
  description,
  icon,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={classNames(
        "flex min-h-[116px] flex-col items-start justify-between rounded-3xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-lg sm:min-h-[132px]",
        checked ? "border-violet-200 bg-violet-50/60 shadow-violet-100" : "border-slate-200 bg-white shadow-slate-100",
      )}
    >
      <span className="flex w-full items-start justify-between gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 ring-1 ring-violet-100">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-slate-900">{title}</span>
          <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">{description}</span>
        </span>
      </span>
      <span className={classNames("relative mt-3 h-6 w-11 rounded-full transition", checked ? "bg-violet-600" : "bg-slate-200")}>
        <span className={classNames("absolute top-1 h-4 w-4 rounded-full bg-white shadow transition", checked ? "right-6" : "right-1")} />
      </span>
    </button>
  );
}

function AddListInput({
  value,
  onChange,
  onAdd,
  placeholder,
  buttonLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  placeholder: string;
  buttonLabel: string;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
      <TextInput
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-700 transition hover:bg-violet-100"
      >
        <Check className="h-4 w-4" />
        {buttonLabel}
      </button>
    </div>
  );
}

function WizardActions({
  step,
  canNext,
  loading,
  onBack,
  onNext,
  onDraft,
  onSubmit,
}: {
  step: number;
  canNext: boolean;
  loading: boolean;
  onBack: () => void;
  onNext: () => void;
  onDraft: () => void;
  onSubmit: () => void;
}) {
  const isFinal = step === STEPS.length - 1;
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.45fr)]" dir="rtl">
      <button
        type="button"
        onClick={onBack}
        disabled={step === 0 || loading}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-14"
      >
        <ArrowRight className="h-4 w-4" />
        بازگشت
      </button>
      <button
        type="button"
        onClick={onDraft}
        disabled={loading}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-5 text-sm font-black text-violet-700 transition hover:bg-violet-50 disabled:opacity-50 sm:h-14"
      >
        <Save className="h-5 w-5" />
        ذخیره پیش‌نویس
      </button>
      <button
        type="button"
        onClick={isFinal ? onSubmit : onNext}
        disabled={loading || !canNext}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-6 text-sm font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45 sm:h-14"
      >
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isFinal ? <Send className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
        {loading ? "در حال ارسال..." : isFinal ? "ارسال برای بررسی" : "ثبت و ادامه"}
      </button>
    </div>
  );
}

function Step1({ form, setForm }: { form: ProductFormData; setForm: React.Dispatch<React.SetStateAction<ProductFormData>> }) {
  const [tagInput, setTagInput] = useState("");

  function addTag() {
    const tag = normalizeText(tagInput);
    if (!tag || form.tags.includes(tag) || form.tags.length >= 8) return;
    setForm((current) => ({ ...current, tags: [...current.tags, tag] }));
    setTagInput("");
  }

  return (
    <div className="space-y-5" dir="rtl">
      <SectionCard title="اطلاعات پایه" description="اطلاعاتی که کارت و صفحه محصول را معرفی می‌کند." icon={<Box className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel required>نام محصول</FieldLabel>
            <TextInput
              value={form.name}
              onChange={(value) => setForm((current) => ({ ...current, name: value }))}
              placeholder="نام محصول خود را وارد کنید"
              maxLength={80}
              icon={<Tag className="h-4 w-4" />}
            />
          </div>
          <div>
            <FieldLabel required>دسته‌بندی</FieldLabel>
            <SelectInput
              value={form.category}
              onChange={(value) => setForm((current) => ({ ...current, category: value as ProductCategory }))}
              options={CATEGORIES}
              placeholder="انتخاب دسته‌بندی"
            />
          </div>
        </div>

        <div className="mt-4">
          <FieldLabel required>خلاصه کوتاه</FieldLabel>
          <TextArea
            value={form.tagline}
            onChange={(value) => setForm((current) => ({ ...current, tagline: value, shortDescription: value }))}
            placeholder="در یک جمله محصول خود را توصیف کنید"
            rows={3}
            maxLength={PRODUCT_TAGLINE_MAX_LENGTH}
          />
        </div>

        <div className="mt-4">
          <FieldLabel>برچسب‌ها</FieldLabel>
          <div className="rounded-3xl border border-slate-200 bg-white p-3 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">
            <input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addTag();
                }
              }}
              placeholder="برچسب‌ها را وارد کنید و Enter بزنید"
              className="mb-3 w-full border-none bg-transparent text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
              dir="rtl"
            />
            <div className="flex flex-wrap gap-2">
              {form.tags.map((tag) => (
                <Chip key={tag} onRemove={() => setForm((current) => ({ ...current, tags: current.tags.filter((item) => item !== tag) }))}>
                  {tag}
                </Chip>
              ))}
              {!form.tags.length ? (
                ["هوش مصنوعی", "آموزش", "فین‌تک", "تحلیل داده"].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => !form.tags.includes(tag) && setForm((current) => ({ ...current, tags: [...current.tags, tag].slice(0, 8) }))}
                    className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-black text-slate-400 ring-1 ring-slate-100 transition hover:bg-violet-50 hover:text-violet-700"
                  >
                    {tag} +
                  </button>
                ))
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel required>وضعیت توسعه</FieldLabel>
            <SelectInput
              value={form.stage}
              onChange={(value) => setForm((current) => ({ ...current, stage: value as ProductStage }))}
              options={STAGES}
              placeholder="انتخاب وضعیت"
            />
          </div>
          <div>
            <FieldLabel>قابلیت‌ها / تنظیمات اولیه</FieldLabel>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-3 text-xs font-bold leading-6 text-slate-500">قابلیت‌ها و تنظیمات اصلی محصول را انتخاب کنید.</p>
              <button
                type="button"
                onClick={() => {
                  const next = form.allowVotes && form.allowDiscussions && form.allowSupport
                    ? { allowVotes: false, allowDiscussions: false, allowSupport: false }
                    : { allowVotes: true, allowDiscussions: true, allowSupport: true };
                  setForm((current) => ({ ...current, ...next }));
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white text-xs font-black text-violet-700 transition hover:bg-violet-50"
              >
                <Sparkles className="h-4 w-4" />
                انتخاب قابلیت‌ها
              </button>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="تنظیمات محصول" description="این گزینه‌ها در metadata محصول ذخیره می‌شود و برای تجربه تعامل محصول قابل استفاده است." icon={<ListChecks className="h-5 w-5" />}>
        <div className="grid gap-3 lg:grid-cols-3">
          <ToggleCard
            title="دریافت رأی"
            description="کاربران بتوانند به پروژه رأی دهند و بازخورد ثبت کنند."
            icon={<ThumbsUp className="h-5 w-5" />}
            checked={form.allowVotes}
            onChange={(value) => setForm((current) => ({ ...current, allowVotes: value }))}
          />
          <ToggleCard
            title="فعال‌سازی گفت‌وگو"
            description="امکان گفت‌وگو و تبادل نظر در بخش نظرات محصول فعال شود."
            icon={<MessageSquare className="h-5 w-5" />}
            checked={form.allowDiscussions}
            onChange={(value) => setForm((current) => ({ ...current, allowDiscussions: value }))}
          />
          <ToggleCard
            title="دریافت حمایت مالی"
            description="امکان دریافت حمایت مالی از کاربران برای پروژه شما فعال شود."
            icon={<HeartHandshake className="h-5 w-5" />}
            checked={form.allowSupport}
            onChange={(value) => setForm((current) => ({ ...current, allowSupport: value }))}
          />
        </div>
      </SectionCard>
    </div>
  );
}

function Step2({ form, setForm }: { form: ProductFormData; setForm: React.Dispatch<React.SetStateAction<ProductFormData>> }) {
  const [featureInput, setFeatureInput] = useState("");
  const [audienceInput, setAudienceInput] = useState("");

  function addFeature() {
    const feature = normalizeText(featureInput);
    if (!feature || form.features.includes(feature) || form.features.length >= 10) return;
    setForm((current) => ({ ...current, features: [...current.features, feature] }));
    setFeatureInput("");
  }

  function addAudience() {
    const audience = normalizeText(audienceInput);
    if (!audience || form.suitableFor.includes(audience) || form.suitableFor.length >= 8) return;
    setForm((current) => ({ ...current, suitableFor: [...current.suitableFor, audience] }));
    setAudienceInput("");
  }

  return (
    <div className="space-y-5" dir="rtl">
      <SectionCard title="جزئیات محصول" description="اینجا درباره مسئله، راه‌حل و ارزش واقعی محصول توضیح بده." icon={<ListChecks className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel required>مسئله‌ای که محصول حل می‌کند</FieldLabel>
            <TextArea
              value={form.problem}
              onChange={(value) => setForm((current) => ({ ...current, problem: value }))}
              placeholder="مشکل یا نیازی که محصول شما برای کاربران حل می‌کند را توضیح دهید"
              rows={4}
              maxLength={300}
            />
          </div>
          <div>
            <FieldLabel required>راه‌حل / ارزش پیشنهادی</FieldLabel>
            <TextArea
              value={form.solution}
              onChange={(value) => setForm((current) => ({ ...current, solution: value }))}
              placeholder="محصول شما چگونه این مشکل را بهتر از راه‌حل‌های موجود حل می‌کند؟"
              rows={4}
              maxLength={300}
            />
          </div>
        </div>

        <div className="mt-4">
          <FieldLabel>معرفی کامل محصول</FieldLabel>
          <TextArea
            value={form.description}
            onChange={(value) => setForm((current) => ({ ...current, description: value }))}
            placeholder="در صورت نیاز توضیح کامل‌تری درباره محصول، مسیر استفاده، مزیت‌ها و محدودیت‌ها بنویسید."
            rows={4}
            maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH}
          />
        </div>

        <div className="mt-4">
          <FieldLabel required>ویژگی‌های کلیدی</FieldLabel>
          <p className="mb-3 text-xs font-bold leading-6 text-slate-500">مهم‌ترین قابلیت‌ها و امکانات محصول را فهرست کنید تا ارزش محصول سریع‌تر درک شود.</p>
          <AddListInput
            value={featureInput}
            onChange={setFeatureInput}
            onAdd={addFeature}
            placeholder="مثلاً: گزارش‌گیری خودکار، پرداخت آنلاین، اتصال به تلگرام"
            buttonLabel="افزودن ویژگی"
          />
          {form.features.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {form.features.map((feature) => (
                <Chip key={feature} onRemove={() => setForm((current) => ({ ...current, features: current.features.filter((item) => item !== feature) }))}>
                  {feature}
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard title="بازار و مدل محصول" description="این اطلاعات برای بررسی بهتر و نمایش دقیق‌تر محصول استفاده می‌شود." icon={<Sparkles className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel required>مخاطبان هدف</FieldLabel>
            <AddListInput
              value={audienceInput}
              onChange={setAudienceInput}
              onAdd={addAudience}
              placeholder="مثلاً: مدیران فروش، فریلنسرها، دانشجوها"
              buttonLabel="افزودن مخاطب"
            />
            {form.suitableFor.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {form.suitableFor.map((audience) => (
                  <Chip key={audience} onRemove={() => setForm((current) => ({ ...current, suitableFor: current.suitableFor.filter((item) => item !== audience) }))}>
                    {audience}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
          <div>
            <FieldLabel>مزیت رقابتی</FieldLabel>
            <TextInput
              value={form.competitiveAdvantage}
              onChange={(value) => setForm((current) => ({ ...current, competitiveAdvantage: value }))}
              placeholder="چه چیزی محصول شما را از رقبا متمایز می‌کند؟"
            />
          </div>
          <div>
            <FieldLabel>نحوه درآمد / مدل کسب‌وکار</FieldLabel>
            <SelectInput
              value={form.businessModel}
              onChange={(value) => setForm((current) => ({ ...current, businessModel: value }))}
              options={BUSINESS_MODELS}
              placeholder="انتخاب مدل درآمد"
            />
          </div>
          <div>
            <FieldLabel>بازار هدف / کشورها</FieldLabel>
            <SelectInput
              value={form.targetMarkets}
              onChange={(value) => setForm((current) => ({ ...current, targetMarkets: value }))}
              options={TARGET_MARKETS}
              placeholder="انتخاب بازار هدف"
            />
          </div>
          <div>
            <FieldLabel>مدل دسترسی</FieldLabel>
            <SelectInput
              value={form.accessModel}
              onChange={(value) => setForm((current) => ({ ...current, accessModel: value }))}
              options={ACCESS_MODELS}
              placeholder="انتخاب مدل دسترسی"
            />
          </div>
          <div>
            <FieldLabel>وب‌سایت یا صفحه رسمی</FieldLabel>
            <TextInput
              value={form.website}
              onChange={(value) => setForm((current) => ({ ...current, website: value }))}
              placeholder="https://yourwebsite.com"
              dir="ltr"
              icon={<Link2 className="h-4 w-4" />}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="نکات تکمیلی" description="اختیاری است، اما به تیم بررسی کمک می‌کند تصویر کامل‌تری از محصول داشته باشد." icon={<FileText className="h-5 w-5" />}>
        <div className="space-y-3">
          <details className="group rounded-2xl border border-slate-200 bg-white p-4 open:bg-slate-50">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-black text-slate-900">
              سؤالات متداول (FAQ)
              <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="mt-3">
              <TextArea value={form.faq} onChange={(value) => setForm((current) => ({ ...current, faq: value }))} placeholder="سؤال و پاسخ‌های پرتکرار کاربران را وارد کنید." rows={3} />
            </div>
          </details>
          <details className="group rounded-2xl border border-slate-200 bg-white p-4 open:bg-slate-50">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-black text-slate-900">
              لینک‌های مرتبط
              <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="mt-3">
              <TextArea value={form.relatedLinks} onChange={(value) => setForm((current) => ({ ...current, relatedLinks: value }))} placeholder="لینک دمو، شبکه‌های اجتماعی، مستندات یا منابع مرتبط را وارد کنید." rows={3} />
            </div>
          </details>
          <details className="group rounded-2xl border border-slate-200 bg-white p-4 open:bg-slate-50">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-black text-slate-900">
              یادداشت‌های اضافی
              <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="mt-3">
              <TextArea value={form.notes} onChange={(value) => setForm((current) => ({ ...current, notes: value }))} placeholder="هر نکته‌ای که لازم است تیم بررسی بداند را اینجا بنویسید." rows={3} />
            </div>
          </details>
        </div>
      </SectionCard>
    </div>
  );
}

function UploadDropZone({
  title,
  description,
  busy,
  onClick,
  onDrop,
  compact = false,
}: {
  title: string;
  description: string;
  busy: boolean;
  onClick: () => void;
  onDrop: (files: FileList) => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (event.dataTransfer.files.length) onDrop(event.dataTransfer.files);
      }}
      className={classNames(
        "group flex w-full flex-col items-center justify-center rounded-3xl border border-dashed border-violet-300 bg-violet-50/30 text-center transition hover:border-violet-500 hover:bg-violet-50 disabled:opacity-60",
        compact ? "min-h-32 p-5" : "min-h-44 p-7",
      )}
    >
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm ring-1 ring-violet-100">
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
      </span>
      <span className="text-sm font-black text-violet-700">{busy ? "در حال آپلود..." : title}</span>
      <span className="mt-2 max-w-md text-xs font-bold leading-6 text-slate-500">{description}</span>
    </button>
  );
}

function Step3({ form, setForm }: { form: ProductFormData; setForm: React.Dispatch<React.SetStateAction<ProductFormData>> }) {
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const docsInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"" | "cover" | "gallery" | "video" | "docs">("");
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.cover);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    setBusy("cover");
    try {
      const data = await uploadToServer(file, "image", "product-cover");
      setForm((current) => ({ ...current, coverImageUrl: data.url, coverImageName: data.name || file.name }));
    } catch (error) {
      showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "تصویر کاور آپلود نشد." });
    } finally {
      setBusy("");
    }
  }

  async function uploadGallery(files: File[]) {
    const room = Math.max(0, 10 - form.galleryUrls.length);
    const selected = files.slice(0, room);
    if (!selected.length) return;
    const error = selected.map((file) => validateUploadFile(file, MEDIA_UPLOAD_RULES.gallery)).find(Boolean);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    setBusy("gallery");
    try {
      const uploaded = await Promise.all(selected.map((file) => uploadToServer(file, "image", "product-gallery")));
      setForm((current) => ({
        ...current,
        galleryUrls: [...current.galleryUrls, ...uploaded.map((item) => item.url)].slice(0, 10),
        galleryNames: [...current.galleryNames, ...uploaded.map((item, index) => item.name || selected[index]?.name || "تصویر")].slice(0, 10),
      }));
    } catch (error) {
      showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "تصاویر گالری آپلود نشد." });
    } finally {
      setBusy("");
    }
  }

  async function uploadVideo(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.video);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    setBusy("video");
    try {
      const data = await uploadToServer(file, "video", "product-video");
      setForm((current) => ({ ...current, videoFileUrl: data.url }));
    } catch (error) {
      showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "ویدیو آپلود نشد." });
    } finally {
      setBusy("");
    }
  }

  async function uploadDocs(files: File[]) {
    if (!files.length) return;
    const error = files.map((file) => validateUploadFile(file, MEDIA_UPLOAD_RULES.document)).find(Boolean);
    if (error) {
      showDashboardToast({ type: "error", title: "فایل مناسب نیست", description: error });
      return;
    }
    setBusy("docs");
    try {
      const uploaded = await Promise.all(files.map((file) => uploadToServer(file, "document", "product-document")));
      setForm((current) => ({
        ...current,
        documents: [...current.documents, ...uploaded.map((item, index) => ({ name: item.name || files[index]?.name || mediaFileNameFromUrl(item.url), url: item.url }))],
      }));
    } catch (error) {
      showDashboardToast({ type: "error", title: "آپلود ناموفق بود", description: error instanceof Error ? error.message : "فایل‌ها آپلود نشد." });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      <input ref={coverInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { void uploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      <input ref={galleryInputRef} type="file" multiple accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { void uploadGallery(Array.from(event.target.files ?? [])); event.currentTarget.value = ""; }} />
      <input ref={videoInputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={(event) => { void uploadVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      <input ref={docsInputRef} type="file" multiple accept="application/pdf" className="hidden" onChange={(event) => { void uploadDocs(Array.from(event.target.files ?? [])); event.currentTarget.value = ""; }} />

      <SectionCard title="تصویر کاور" description="تصویر اصلی محصول که در صفحه محصول و کارت‌ها نمایش داده می‌شود." icon={<ImageIcon className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50">
            {form.coverImageUrl ? (
              <div className="group relative aspect-[4/3]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.coverImageUrl} alt={form.coverImageName || form.name || "تصویر کاور"} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, coverImageName: "", coverImageUrl: "" }))}
                  className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-slate-500 shadow transition hover:bg-rose-50 hover:text-rose-500"
                  aria-label="حذف تصویر کاور"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="grid aspect-[4/3] place-items-center text-center text-slate-400">
                <div>
                  <ImageIcon className="mx-auto h-9 w-9" />
                  <p className="mt-2 text-xs font-black">پیش‌نمایش</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverInputRef.current?.click())}
              className="h-12 w-full border-t border-slate-200 bg-white text-xs font-black text-violet-700 transition hover:bg-violet-50"
            >
              {form.coverImageUrl ? "تغییر تصویر" : "انتخاب تصویر"}
            </button>
          </div>
          <UploadDropZone
            title="برای آپلود تصویر، فایل را اینجا بکشید یا کلیک کنید"
            description="فرمت‌های مجاز: JPG، PNG، WEBP — حداکثر حجم ۵MB — ابعاد پیشنهادی 1280×720"
            busy={busy === "cover"}
            onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverInputRef.current?.click())}
            onDrop={(files) => void uploadCover(files[0])}
          />
        </div>
      </SectionCard>

      <SectionCard title="گالری تصاویر" description="تصاویر بیشتر از محصول برای نمایش جزئیات بهتر." icon={<ImageIcon className="h-5 w-5" />}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {form.galleryUrls.map((url, index) => (
            <div key={`${url}-${index}`} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={form.galleryNames[index] || `تصویر ${index + 1}`} className="aspect-square h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, galleryUrls: current.galleryUrls.filter((_, itemIndex) => itemIndex !== index), galleryNames: current.galleryNames.filter((_, itemIndex) => itemIndex !== index) }))}
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-slate-500 shadow transition hover:bg-rose-50 hover:text-rose-500"
                aria-label="حذف تصویر"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {form.galleryUrls.length < 10 ? (
            <button
              type="button"
              onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.gallery, () => galleryInputRef.current?.click())}
              className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-dashed border-violet-300 bg-violet-50/30 text-xs font-black text-violet-700 transition hover:border-violet-500 hover:bg-violet-50"
            >
              {busy === "gallery" ? <Loader2 className="mb-2 h-6 w-6 animate-spin" /> : <Upload className="mb-2 h-6 w-6" />}
              افزودن تصویر
            </button>
          ) : null}
        </div>
        <p className="mt-3 text-xs font-bold text-slate-400">حداقل ۲ و حداکثر ۱۰ تصویر — هر تصویر حداکثر ۵MB</p>
      </SectionCard>

      <SectionCard title="ویدیو معرفی (اختیاری)" description="برای معرفی بهتر محصول، لینک ویدیو یا فایل کوتاه معرفی را وارد کنید." icon={<Video className="h-5 w-5" />}>
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <button
            type="button"
            onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoInputRef.current?.click())}
            className="group relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-950 text-white"
          >
            {form.videoFileUrl ? (
              <video src={form.videoFileUrl} className="aspect-video w-full object-cover" controls />
            ) : (
              <div className="grid aspect-video place-items-center bg-gradient-to-br from-slate-900 to-violet-900">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/30 transition group-hover:scale-105">
                  <Video className="h-6 w-6" />
                </span>
              </div>
            )}
          </button>
          <div className="space-y-3">
            <FieldLabel>لینک ویدیو</FieldLabel>
            <TextInput
              value={form.videoUrl}
              onChange={(value) => setForm((current) => ({ ...current, videoUrl: value }))}
              placeholder="https://www.aparat.com/v/xyz"
              dir="ltr"
              icon={<Link2 className="h-4 w-4" />}
            />
            <UploadDropZone
              title={form.videoFileUrl ? "برای تغییر ویدیو کلیک کنید" : "آپلود فایل ویدیو"}
              description="MP4 یا WEBM — حداکثر ۵۰MB"
              busy={busy === "video"}
              compact
              onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoInputRef.current?.click())}
              onDrop={(files) => void uploadVideo(files[0])}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="فایل‌های ضمیمه / کاتالوگ / بروشور (اختیاری)" description="کاتالوگ، بروشور یا فایل‌های راهنما را در قالب PDF اضافه کنید." icon={<FileText className="h-5 w-5" />}>
        <UploadDropZone
          title="برای آپلود فایل، فایل را اینجا بکشید یا کلیک کنید"
          description="فرمت مجاز: PDF — حداکثر حجم هر فایل ۱۰MB"
          busy={busy === "docs"}
          onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.document, () => docsInputRef.current?.click())}
          onDrop={(files) => void uploadDocs(Array.from(files))}
          compact
        />
        {form.documents.length ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {form.documents.map((document, index) => (
              <div key={`${document.url}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2">
                <a href={document.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-xs font-black text-slate-700 hover:text-violet-700">
                  {document.name}
                </a>
                <button type="button" onClick={() => setForm((current) => ({ ...current, documents: current.documents.filter((_, itemIndex) => itemIndex !== index) }))} className="text-slate-400 hover:text-rose-500" aria-label="حذف فایل">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="فرمت‌های مجاز" icon={<Info className="h-5 w-5" />}>
          <div className="grid grid-cols-2 gap-3 text-center text-xs font-black text-slate-600 sm:grid-cols-5">
            {["JPG", "PNG", "WEBP", "MP4", "PDF"].map((format) => (
              <span key={format} className="rounded-2xl bg-slate-50 px-3 py-3 ring-1 ring-slate-100">{format}</span>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="نکات کیفیت تصویر" icon={<Sparkles className="h-5 w-5" />}>
          <ul className="space-y-2 text-xs font-bold leading-6 text-slate-500">
            <li>• از تصاویر روشن، واضح و بدون واترمارک استفاده کنید.</li>
            <li>• ابعاد پیشنهادی کاور حداقل ۱۲۸۰×۷۲۰ پیکسل است.</li>
            <li>• محصول را از زاویه‌های مختلف نمایش دهید.</li>
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}

function ReviewRow({ title, summary, icon, onEdit }: { title: string; summary: string; icon: ReactNode; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <button type="button" onClick={onEdit} className="inline-flex items-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100">
        <Pencil className="h-3.5 w-3.5" />
        ویرایش
      </button>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-3 text-right">
        <div className="min-w-0">
          <p className="text-sm font-black text-slate-900">{title}</p>
          <p className="mt-1 truncate text-xs font-bold text-slate-500">{summary}</p>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">{icon}</span>
      </div>
    </div>
  );
}

function Step4({ form, setForm, goToStep }: { form: ProductFormData; setForm: React.Dispatch<React.SetStateAction<ProductFormData>>; goToStep: (step: number) => void }) {
  const readyItems = [
    { label: "اطلاعات پایه تکمیل شده است", done: Boolean(form.name && form.category && form.tagline) },
    { label: "جزئیات محصول تکمیل شده است", done: Boolean(form.problem && form.solution && form.features.length) },
    { label: "تصاویر و رسانه‌ها بررسی شده است", done: true },
    { label: "تنظیمات تعامل پیکربندی شده است", done: true },
    { label: "قوانین و شرایط تأیید شده است", done: form.acceptedTerms },
  ];

  return (
    <div className="space-y-5" dir="rtl">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)]">
        <SectionCard title="خلاصه اطلاعات ثبت‌شده" icon={<FileText className="h-5 w-5" />}>
          <div className="space-y-3">
            <ReviewRow
              title="اطلاعات پایه"
              summary={`${form.name || "نام محصول"} • ${form.category || "دسته‌بندی"} • ${form.stage}`}
              icon={<Box className="h-5 w-5" />}
              onEdit={() => goToStep(0)}
            />
            <ReviewRow
              title="جزئیات محصول"
              summary={`${form.features.length || 0} ویژگی • ${form.suitableFor.length || 0} مخاطب هدف • ${form.businessModel || "مدل درآمد مشخص نشده"}`}
              icon={<ListChecks className="h-5 w-5" />}
              onEdit={() => goToStep(1)}
            />
            <ReviewRow
              title="رسانه"
              summary={`${form.coverImageUrl ? "۱ کاور" : "بدون کاور"} • ${form.galleryUrls.length} تصویر • ${form.videoFileUrl || form.videoUrl ? "۱ ویدیو" : "بدون ویدیو"}`}
              icon={<ImageIcon className="h-5 w-5" />}
              onEdit={() => goToStep(2)}
            />
            <ReviewRow
              title="تنظیمات تعامل"
              summary={`${form.allowVotes ? "رأی فعال" : "رأی غیرفعال"} • ${form.allowDiscussions ? "گفت‌وگو فعال" : "گفت‌وگو غیرفعال"} • ${form.allowSupport ? "حمایت فعال" : "حمایت غیرفعال"}`}
              icon={<Sparkles className="h-5 w-5" />}
              onEdit={() => goToStep(0)}
            />
          </div>
        </SectionCard>

        <div className="space-y-5">
          <SectionCard title="چک‌لیست آمادگی برای انتشار" icon={<CheckCircle2 className="h-5 w-5" />}>
            <ul className="space-y-3">
              {readyItems.map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 py-2 text-xs font-black text-slate-600 ring-1 ring-slate-100">
                  <span>{item.label}</span>
                  <span className={classNames("grid h-7 w-7 shrink-0 place-items-center rounded-full", item.done ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600")}>
                    {item.done ? <Check className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="rounded-[1.7rem] border border-amber-200 bg-amber-50 p-5 text-right shadow-sm" dir="rtl">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-amber-600 ring-1 ring-amber-200">
                <Info className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-black text-amber-900">پس از ارسال برای بررسی</h3>
                <p className="mt-2 text-xs font-bold leading-6 text-amber-700">محصول شما برای تیم بررسی ارسال می‌شود. پس از تأیید، در صفحه محصول منتشر می‌شود و کاربران می‌توانند آن را مشاهده کنند.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="تنظیمات انتشار" icon={<CalendarDays className="h-5 w-5" />}>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { key: "draft" as const, title: "ذخیره به‌عنوان پیش‌نویس", description: "برای ادامه بعدی ذخیره شود" },
              { key: "review" as const, title: "ارسال برای بررسی", description: "اکنون برای بررسی تیم ارسال شود" },
              { key: "scheduled" as const, title: "زمان‌بندی انتشار", description: "زمان ارسال را مشخص کنید" },
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setForm((current) => ({ ...current, publishMode: option.key }))}
                className={classNames(
                  "rounded-2xl border p-4 text-right transition hover:bg-violet-50",
                  form.publishMode === option.key ? "border-violet-300 bg-violet-50 ring-2 ring-violet-100" : "border-slate-200 bg-white",
                )}
              >
                <span className="mb-3 block h-5 w-5 rounded-full border border-slate-300 bg-white p-1">
                  <span className={classNames("block h-full w-full rounded-full", form.publishMode === option.key ? "bg-violet-600" : "bg-transparent")} />
                </span>
                <span className="block text-xs font-black text-slate-900">{option.title}</span>
                <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-500">{option.description}</span>
              </button>
            ))}
          </div>
          <div className="mt-4">
            <FieldLabel>تاریخ و زمان ارسال</FieldLabel>
            <TextInput
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(value) => setForm((current) => ({ ...current, scheduledAt: value, launchAt: value }))}
              dir="ltr"
            />
          </div>
        </SectionCard>

        <SectionCard title="قوانین و شرایط انتشار" icon={<FileText className="h-5 w-5" />}>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-right">
            <input
              type="checkbox"
              checked={form.acceptedTerms}
              onChange={(event) => setForm((current) => ({ ...current, acceptedTerms: event.target.checked }))}
              className="mt-1 h-5 w-5 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-xs font-bold leading-7 text-slate-600">اینجانب قوانین و شرایط انتشار را مطالعه کرده‌ام و تأیید می‌کنم که اطلاعات واردشده صحیح و متعلق به من است.</span>
          </label>
          <Link href="/terms" target="_blank" className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white text-xs font-black text-violet-700 transition hover:bg-violet-50">
            <ExternalLink className="h-4 w-4" />
            مشاهده قوانین و شرایط
          </Link>
        </SectionCard>
      </div>
    </div>
  );
}

export default function ProductSubmitForm({ embedded = false }: { embedded?: boolean }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ProductFormData>(INITIAL_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<ProductFormData>;
      setForm((current) => ({ ...current, ...parsed }));
    } catch {
      // ignore corrupted local draft
    }
  }, []);

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function canNextStep(currentStep = step) {
    if (currentStep === 0) return Boolean(normalizeText(form.name) && form.category && normalizeText(form.tagline) && form.stage);
    if (currentStep === 1) return Boolean(normalizeText(form.problem) && normalizeText(form.solution) && form.features.length > 0);
    if (currentStep === 2) return true;
    return form.acceptedTerms;
  }

  function saveDraft(showToast = true) {
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
      if (showToast) showDashboardToast({ type: "success", title: "پیش‌نویس ذخیره شد" });
    } catch {
      if (showToast) showDashboardToast({ type: "error", title: "پیش‌نویس ذخیره نشد" });
    }
  }

  function handleNext() {
    if (!canNextStep()) return;
    saveDraft(false);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  function handleBack() {
    setStep((current) => Math.max(current - 1, 0));
  }

  async function handleSubmit() {
    if (!canNextStep(0) || !canNextStep(1) || !canNextStep(3)) {
      setError("اطلاعات ضروری محصول کامل نیست.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const description = buildDescription(form);
      const payload = {
        ...form,
        name: normalizeText(form.name),
        tagline: normalizeText(form.tagline),
        shortDescription: normalizeText(form.shortDescription || form.tagline),
        description: description || normalizeText(form.tagline),
        tags: form.tags.map(normalizeText).filter(Boolean),
        website: form.website.trim(),
        demoUrl: form.demoUrl.trim(),
        purchaseUrl: form.purchaseUrl.trim(),
        videoUrl: form.videoUrl.trim(),
        metadata: {
          problem: form.problem,
          solution: form.solution,
          competitiveAdvantage: form.competitiveAdvantage,
          businessModel: form.businessModel,
          targetMarkets: form.targetMarkets,
          faq: form.faq,
          relatedLinks: form.relatedLinks,
          notes: form.notes,
          engagement: {
            allowVotes: form.allowVotes,
            allowDiscussions: form.allowDiscussions,
            allowSupport: form.allowSupport,
          },
          publishMode: form.publishMode,
          scheduledAt: form.scheduledAt,
        },
      };

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "ثبت محصول ناموفق بود.");
        return;
      }
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      showDashboardToast({ type: "success", title: "محصول ثبت شد", description: "محصول برای بررسی ارسال شد." });
      setSubmitted(true);
    } catch {
      setError("ثبت محصول ناموفق بود. اتصال اینترنت را بررسی کن.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className={embedded ? "w-full" : "min-h-screen bg-slate-50 px-4 py-12"}>
        <div className="mx-auto max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)]" dir="rtl">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-10 w-10" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">محصول با موفقیت ثبت شد</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">تیم رواج محصول شما را بررسی می‌کند. نتیجه را در داشبورد پیگیری کنید.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link href="/me?view=products" className="inline-flex h-12 items-center justify-center rounded-2xl bg-violet-600 text-sm font-black text-white transition hover:bg-violet-700">
              محصولات من
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setStep(0);
                setForm(INITIAL_FORM);
              }}
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50"
            >
              ثبت محصول جدید
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-slate-50 px-4 py-10"}>
      <div className="mx-auto w-full max-w-6xl" dir="rtl">
        <div className="mb-8 rounded-[2rem] border border-slate-200 bg-white/90 px-4 py-6 text-center shadow-[0_24px_80px_rgba(15,23,42,0.06)] backdrop-blur sm:px-8 sm:py-8">
          {!embedded ? (
            <Link href="/me?view=products" className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-500 transition hover:border-violet-200 hover:text-violet-700">
              <ArrowRight className="h-4 w-4" />
              بازگشت به محصولات من
            </Link>
          ) : null}
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">ثبت محصول جدید</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-7 text-slate-500">اطلاعات محصول خود را وارد کنید تا برای بررسی و انتشار آماده شود</p>
          <div className="mt-7">
            <StepBar step={step} />
          </div>
        </div>

        <div className="rounded-[2rem] border border-slate-200 bg-white/80 p-3 shadow-[0_24px_80px_rgba(15,23,42,0.06)] sm:p-5">
          {step === 0 ? <Step1 form={form} setForm={setForm} /> : null}
          {step === 1 ? <Step2 form={form} setForm={setForm} /> : null}
          {step === 2 ? <Step3 form={form} setForm={setForm} /> : null}
          {step === 3 ? <Step4 form={form} setForm={setForm} goToStep={setStep} /> : null}

          {error ? (
            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-600">
              {error}
            </div>
          ) : null}

          <WizardActions
            step={step}
            canNext={canNextStep()}
            loading={loading}
            onBack={handleBack}
            onNext={handleNext}
            onDraft={() => saveDraft(true)}
            onSubmit={handleSubmit}
          />
        </div>
      </div>
    </div>
  );
}
