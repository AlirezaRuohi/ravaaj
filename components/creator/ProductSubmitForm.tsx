"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  FileText,
  Globe2,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  Tag,
  Upload,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { MEDIA_UPLOAD_RULES, UploadRulesDialog, mediaFileNameFromUrl, validateUploadFile, type UploadRule } from "@/components/media/UploadRulesDialog";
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
  const res = await fetch("/api/upload", { method: "POST", credentials: "include", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "آپلود ناموفق بود.");
  return { url: data.url as string, name: data.name as string };
}

// ─── Types ─────────────────────────────────────────────────────────────────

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

type ContactMethod = "email" | "telegram" | "phone" | "website";

const PRODUCT_TAGLINE_MAX_LENGTH = 60;
const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 180;
const PRODUCT_DESCRIPTION_MAX_LENGTH = 2000;

type ProductBadgeDraft = {
  title: string;
  description: string;
  imageUrl: string;
  link: string;
};

type RelatedProductOption = {
  name: string;
  slug: string;
  tagline?: string;
  category?: string;
  cover?: string;
  icon?: string;
};

interface FormData {
  name: string;
  slug: string;
  category: ProductCategory;
  stage: ProductStage;
  tagline: string;
  shortDescription: string;
  description: string;
  tags: string[];
  badges: ProductBadgeDraft[];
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
  contactMethods: ContactMethod[];
  email: string;
  telegram: string;
  phone: string;
  purchaseUrl: string;
  price: string;
  priceNote: string;
}

const INITIAL_FORM: FormData = {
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

const STAGE_COLORS: Record<ProductStage, string> = {
  "ایده اولیه": "bg-orange-100 text-orange-700",
  "در حال ساخت": "bg-sky-100 text-sky-700",
  "نسخه آزمایشی": "bg-violet-100 text-violet-700",
  "آماده عرضه": "bg-emerald-100 text-emerald-700",
};

const STEPS = [
  { label: "اطلاعات اصلی", icon: Box },
  { label: "رسانه", icon: ImageIcon },
  { label: "ارتباط و خرید", icon: MessageSquare },
  { label: "بررسی و ارسال", icon: Send },
];

// ─── Step Progress Bar ──────────────────────────────────────────────────────

function StepBar({ step }: { step: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8" dir="rtl">
      {STEPS.map((s, i) => {
        const active = i === step;
        const done = i < step;
        const Icon = s.icon;
        return (
          <div key={i} className="flex items-center gap-2">
            <div className="flex flex-col items-center gap-1">
              <div
                className={[
                  "w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all",
                  done
                    ? "bg-[#35108E] border-[#35108E] text-white"
                    : active
                    ? "bg-white border-[#35108E] text-[#35108E]"
                    : "bg-white border-slate-200 text-slate-400",
                ].join(" ")}
              >
                {done ? <Check size={16} /> : <Icon size={16} />}
              </div>
              <span
                className={[
                  "text-xs font-bold hidden sm:block",
                  active ? "text-[#35108E]" : done ? "text-[#18133D]" : "text-slate-400",
                ].join(" ")}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={[
                  "w-8 sm:w-14 h-0.5 mb-4",
                  i < step ? "bg-[#35108E]" : "bg-slate-200",
                ].join(" ")}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Shared UI helpers ──────────────────────────────────────────────────────

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-bold text-[#18133D] mb-1.5">
      {children}
      {required && <span className="text-rose-500 mr-1">*</span>}
    </label>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
      dir="rtl"
    />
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
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors resize-none"
        dir="rtl"
      />
      {maxLength && (
        <span className="absolute left-3 bottom-2 text-xs text-slate-400">
          {value.length}/{maxLength}
        </span>
      )}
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
  onChange: (v: string) => void;
  options: string[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] focus:border-[#35108E] focus:outline-none transition-colors cursor-pointer"
        dir="rtl"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
      />
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-5">
      <h3 className="text-base font-black text-[#18133D]">{title}</h3>
      {children}
    </div>
  );
}

// ─── Step 1 — اطلاعات اصلی ────────────────────────────────────────────────

function Step1({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  const [tagInput, setTagInput] = useState("");
  const [badgeDraft, setBadgeDraft] = useState<ProductBadgeDraft>({ title: "", description: "", imageUrl: "", link: "" });
  const badgeUploadInputRef = useRef<HTMLInputElement>(null);
  const [badgeImageSource, setBadgeImageSource] = useState<"upload" | "url">("upload");
  const [badgeImageName, setBadgeImageName] = useState("");
  const [badgeImageUploading, setBadgeImageUploading] = useState(false);
  const [badgeUploadError, setBadgeUploadError] = useState<string | null>(null);
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const [relatedOptions, setRelatedOptions] = useState<RelatedProductOption[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [featureInput, setFeatureInput] = useState("");
  const [suitableInput, setSuitableInput] = useState("");

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  function addTag() {
    const t = tagInput.trim();
    if (t && !form.tags.includes(t) && form.tags.length < 8) {
      setForm((f) => ({ ...f, tags: [...f.tags, t] }));
      setTagInput("");
    }
  }

  useEffect(() => {
    let active = true;
    setRelatedLoading(true);
    fetch("/api/products", { credentials: "include" })
      .then((r) => r.json())
      .then((d: { products?: RelatedProductOption[] }) => {
        if (active) setRelatedOptions(d.products ?? []);
      })
      .catch(() => {})
      .finally(() => { if (active) setRelatedLoading(false); });
    return () => { active = false; };
  }, []);

  function addBadge() {
    const title = badgeDraft.title.trim();
    if (!title || form.badges.length >= 8) return;
    const exists = form.badges.some((badge) => badge.title.trim() === title);
    if (exists) return;
    setForm((f) => ({
      ...f,
      badges: [...f.badges, {
        title,
        description: badgeDraft.description.trim(),
        imageUrl: badgeDraft.imageUrl.trim(),
        link: badgeDraft.link.trim(),
      }],
    }));
    setBadgeDraft({ title: "", description: "", imageUrl: "", link: "" });
    setBadgeImageSource("upload");
    setBadgeImageName("");
  }

  async function uploadBadgeImage(file?: File) {
    if (!file) return;
    const error = validateUploadFile(file, MEDIA_UPLOAD_RULES.badge);
    if (error) { setBadgeUploadError(error); return; }
    setBadgeUploadError(null);
    setBadgeImageUploading(true);
    try {
      const data = await uploadToServer(file, "image", "badge");
      setBadgeImageSource("upload");
      setBadgeDraft((b) => ({ ...b, imageUrl: data.url }));
      setBadgeImageName(data.name || file.name || mediaFileNameFromUrl(data.url));
    } catch (err) {
      setBadgeUploadError(err instanceof Error ? err.message : "آپلود تصویر نشان ناموفق بود.");
    } finally {
      setBadgeImageUploading(false);
    }
  }


  function toggleRelatedProduct(slug: string) {
    setForm((f) => {
      const exists = f.relatedProducts.includes(slug);
      const next = exists ? f.relatedProducts.filter((item) => item !== slug) : f.relatedProducts.length < 8 ? [...f.relatedProducts, slug] : f.relatedProducts;
      return { ...f, relatedProducts: next };
    });
  }

  function addFeature() {
    const t = featureInput.trim();
    if (t && !form.features.includes(t) && form.features.length < 10) {
      setForm((f) => ({ ...f, features: [...f.features, t] }));
      setFeatureInput("");
    }
  }

  function addSuitable() {
    const t = suitableInput.trim();
    if (t && !form.suitableFor.includes(t) && form.suitableFor.length < 8) {
      setForm((f) => ({ ...f, suitableFor: [...f.suitableFor, t] }));
      setSuitableInput("");
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      <SectionCard title="مشخصات اصلی محصول">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel required>نام محصول</FieldLabel>
            <TextInput
              value={form.name}
              onChange={(v) => setForm((f) => ({ ...f, name: v }))}
              placeholder="مثلاً: رواج‌پی، دیجی‌کار، ..."
              maxLength={80}
            />
          </div>
          <div>
            <FieldLabel required>دسته‌بندی</FieldLabel>
            <SelectInput
              value={form.category}
              onChange={(v) => setForm((f) => ({ ...f, category: v as ProductCategory }))}
              options={CATEGORIES}
              placeholder="انتخاب کنید..."
            />
          </div>
        </div>

        <SlugField name={form.name} value={form.slug} onChange={(s) => setForm((f) => ({ ...f, slug: s }))} segment="products" />

        <div>
          <FieldLabel required>مرحله محصول</FieldLabel>
          <div className="flex flex-wrap gap-2 mt-1">
            {STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => setForm((f) => ({ ...f, stage }))}
                className={[
                  "px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all",
                  form.stage === stage
                    ? "border-[#35108E] " + STAGE_COLORS[stage]
                    : "border-slate-200 bg-slate-50 text-slate-500",
                ].join(" ")}
              >
                {stage}
              </button>
            ))}
          </div>
        </div>

        <div>
          <FieldLabel required>توضیح زیر عنوان</FieldLabel>
          <TextInput
            value={form.tagline}
            onChange={(v) => setForm((f) => ({ ...f, tagline: v }))}
            placeholder="مثلاً: وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها"
            maxLength={PRODUCT_TAGLINE_MAX_LENGTH}
          />
          <p className="mt-1 text-[11px] font-bold text-slate-400">{form.tagline.length}/{PRODUCT_TAGLINE_MAX_LENGTH} کاراکتر</p>
        </div>

        <div>
          <FieldLabel required>توضیح کوتاه</FieldLabel>
          <p className="mb-2 mt-1 text-[11px] font-bold text-slate-400">این متن زیر نام و آیکون صفحه محصول نمایش داده می‌شود و از معرفی کامل جداست.</p>
          <TextArea
            value={form.shortDescription}
            onChange={(v) => setForm((f) => ({ ...f, shortDescription: v }))}
            placeholder="مثلاً: رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند..."
            rows={3}
            maxLength={PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH}
          />
        </div>

        <div>
          <FieldLabel required>معرفی کامل محصول</FieldLabel>
          <TextArea
            value={form.description}
            onChange={(v) => setForm((f) => ({ ...f, description: v }))}
            placeholder="بنویس محصول چه مشکلی رو حل می‌کند، برای چه کسانی است و چرا ارزش دارد..."
            rows={6}
            maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH}
          />
        </div>
      </SectionCard>

      <SectionCard title="امکانات و مخاطب محصول">
        <div>
          <FieldLabel>امکانات / ویژگی‌های محصول (تا ۱۰ مورد)</FieldLabel>
          <div className="flex gap-2">
            <input
              type="text"
              value={featureInput}
              onChange={(e) => setFeatureInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addFeature();
                }
              }}
              placeholder="مثلاً: رزرو آنلاین بدون تماس تلفنی — Enter بزن"
              className="flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
              dir="rtl"
            />
            <button type="button" onClick={addFeature} className="px-4 py-2 rounded-xl bg-[#35108E] text-white text-sm font-bold hover:bg-[#18133D] transition-colors">
              <Check size={16} />
            </button>
          </div>
          {form.features.length > 0 && (
            <ul className="mt-3 space-y-2">
              {form.features.map((feat) => (
                <li key={feat} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm font-bold text-[#18133D]">
                  <span className="flex items-center gap-2"><Check size={14} className="text-emerald-500" /> {feat}</span>
                  <button type="button" onClick={() => setForm((f) => ({ ...f, features: f.features.filter((x) => x !== feat) }))} className="group text-slate-400 hover:text-rose-500">
                    <X size={14} className="transition-transform duration-300 group-hover:rotate-90" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-400 mt-1">همین‌ها در صفحهٔ محصول به‌صورت فهرست «امکانات» نمایش داده می‌شوند.</p>
        </div>

        <div>
          <FieldLabel>مناسب برای چه کسانی؟ (تا ۸ مورد)</FieldLabel>
          <div className="flex gap-2">
            <input
              type="text"
              value={suitableInput}
              onChange={(e) => setSuitableInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSuitable();
                }
              }}
              placeholder="مثلاً: کافه‌ها و رستوران‌ها — Enter بزن"
              className="flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
              dir="rtl"
            />
            <button type="button" onClick={addSuitable} className="px-4 py-2 rounded-xl bg-[#35108E] text-white text-sm font-bold hover:bg-[#18133D] transition-colors">
              <Tag size={16} />
            </button>
          </div>
          {form.suitableFor.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {form.suitableFor.map((s) => (
                <span key={s} className="flex items-center gap-1 px-3 py-1 rounded-full bg-sky-100 text-sky-700 text-xs font-bold">
                  {s}
                  <button type="button" onClick={() => setForm((f) => ({ ...f, suitableFor: f.suitableFor.filter((x) => x !== s) }))} className="group">
                    <X size={12} className="transition-transform duration-300 group-hover:rotate-90" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard title="برچسب‌ها و لینک‌ها">
        <div>
          <FieldLabel>برچسب‌ها (تا ۸ برچسب)</FieldLabel>
          <div className="flex gap-2">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag();
                }
              }}
              placeholder="برچسب بزن و Enter بزن..."
              className="flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
              dir="rtl"
            />
            <button
              type="button"
              onClick={addTag}
              className="px-4 py-2 rounded-xl bg-[#35108E] text-white text-sm font-bold hover:bg-[#18133D] transition-colors"
            >
              <Tag size={16} />
            </button>
          </div>
          {form.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {form.tags.map((tag) => (
                <span
                  key={tag}
                  className="flex items-center gap-1 px-3 py-1 rounded-full bg-violet-100 text-violet-700 text-xs font-bold"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }))
                    }
                    className="group"
                  >
                    <X size={12} className="transition-transform duration-300 group-hover:rotate-90" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="rounded-[1.35rem] border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-amber-50/50 p-4 shadow-sm">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <FieldLabel>نشان‌ها، رتبه‌ها و مجوزها</FieldLabel>
                <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">برای هر مورد می‌توانی عنوان، تصویر یا لینک مدرک/صفحه مرجع و توضیح کوتاه وارد کنی.</p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{form.badges.length}/۸</span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <FieldLabel>عنوان نشان</FieldLabel>
                <TextInput value={badgeDraft.title} onChange={(v) => setBadgeDraft((b) => ({ ...b, title: v }))} placeholder="مثلاً: مجوز دانش‌بنیان" />
              </div>
              <div>
                <FieldLabel>لینک نشان یا مرجع</FieldLabel>
                <input
                  type="url"
                  value={badgeDraft.link}
                  onChange={(e) => setBadgeDraft((b) => ({ ...b, link: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-xl border-2 border-violet-100 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none"
                  dir="ltr"
                />
              </div>
              <div>
                <FieldLabel>تصویر نشان</FieldLabel>
                <div className="space-y-2 rounded-2xl bg-white/80 p-2 ring-1 ring-violet-100">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button type="button" onClick={() => { setBadgeImageSource("upload"); setBadgeDraft((b) => ({ ...b, imageUrl: "" })); setBadgeImageName(""); }} className={["rounded-xl px-3 py-2 text-xs font-black ring-1 transition", badgeImageSource === "upload" ? "bg-[#35108E] text-white ring-[#35108E]" : "bg-white text-slate-500 ring-violet-100 hover:bg-violet-50 hover:text-[#35108E]"].join(" ")}>آپلود تصویر</button>
                    <button type="button" onClick={() => { setBadgeImageSource("url"); setBadgeDraft((b) => ({ ...b, imageUrl: "" })); setBadgeImageName(""); }} className={["rounded-xl px-3 py-2 text-xs font-black ring-1 transition", badgeImageSource === "url" ? "bg-[#35108E] text-white ring-[#35108E]" : "bg-white text-slate-500 ring-violet-100 hover:bg-violet-50 hover:text-[#35108E]"].join(" ")}>لینک مستقیم تصویر</button>
                  </div>
                  {badgeImageSource === "url" ? (
                    <input
                      type="url"
                      value={badgeDraft.imageUrl}
                      onChange={(e) => { setBadgeImageName(""); setBadgeDraft((b) => ({ ...b, imageUrl: e.target.value })); }}
                      placeholder="https://example.com/badge.png"
                      className="w-full rounded-xl border-2 border-violet-100 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none"
                      dir="ltr"
                    />
                  ) : (
                    <>
                      <button type="button" disabled={badgeImageUploading} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.badge, () => badgeUploadInputRef.current?.click())} className={["inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-violet-100 bg-white px-3 py-2.5 text-xs font-black text-[#35108E] transition hover:bg-violet-50", badgeImageUploading ? "opacity-60" : ""].join(" ")}>
                        {badgeImageUploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                        {badgeDraft.imageUrl ? "تغییر عکس" : "آپلود عکس"}
                      </button>
                      <input ref={badgeUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={badgeImageUploading} onChange={(e) => { void uploadBadgeImage(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                    </>
                  )}
                </div>
                {badgeDraft.imageUrl ? (
                  <div className="mt-2 flex items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-violet-100">
                    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-amber-50 ring-1 ring-amber-100">
                      <img src={badgeDraft.imageUrl} alt={badgeDraft.title || "تصویر نشان"} className="h-full w-full object-cover" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-right text-[11px] font-black text-slate-500">{badgeImageSource === "upload" ? (badgeImageName || mediaFileNameFromUrl(badgeDraft.imageUrl)) : "لینک تصویر ثبت شده"}</span>
                    <button type="button" onClick={() => { setBadgeDraft((b) => ({ ...b, imageUrl: "" })); setBadgeImageName(""); }} className="group rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><X size={13} className="transition-transform duration-300 group-hover:rotate-90" /></button>
                  </div>
                ) : null}
                {badgeUploadError ? <p className="mt-1 text-[11px] font-bold text-rose-500">{badgeUploadError}</p> : null}
              </div>
              <div>
                <FieldLabel>توضیحات کوتاه</FieldLabel>
                <TextInput value={badgeDraft.description} onChange={(v) => setBadgeDraft((b) => ({ ...b, description: v }))} placeholder="این نشان بابت چه چیزی دریافت شده؟" />
              </div>
            </div>
            <button type="button" onClick={addBadge} disabled={!badgeDraft.title.trim()} className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-[#35108E] px-4 py-2.5 text-xs font-black text-white transition hover:bg-[#18133D] disabled:opacity-50">
              <Tag size={14} /> افزودن نشان
            </button>

            {form.badges.length ? (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {form.badges.map((badge) => (
                  <article key={badge.title} className="group overflow-hidden rounded-2xl border border-violet-100 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start gap-3">
                      <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-amber-50 text-xl ring-1 ring-amber-100">
                        {badge.imageUrl ? <img src={badge.imageUrl} alt={badge.title} className="h-full w-full object-cover" /> : "🏆"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="line-clamp-1 text-xs font-black text-slate-900">{badge.title}</p>
                          <button type="button" onClick={() => setForm((f) => ({ ...f, badges: f.badges.filter((b) => b.title !== badge.title) }))} className="group shrink-0 rounded-lg p-1 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><X size={13} className="transition-transform duration-300 group-hover:rotate-90" /></button>
                        </div>
                        {badge.description ? <p className="mt-1 line-clamp-2 text-[11px] font-bold leading-5 text-slate-500">{badge.description}</p> : null}
                        {badge.link ? <p className="mt-1 truncate text-[10px] font-bold text-violet-500" dir="ltr">{badge.link}</p> : null}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-[1.35rem] border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-white p-4 shadow-sm">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <FieldLabel>محصولات مرتبط</FieldLabel>
                <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">محصولات مرتبط فقط از بین محصول‌های منتشرشده سایت انتخاب می‌شوند.</p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-black text-sky-700 ring-1 ring-sky-100">{form.relatedProducts.length}/۸</span>
            </div>
            {relatedLoading ? <p className="rounded-2xl bg-white p-4 text-center text-xs font-black text-slate-400 ring-1 ring-slate-100">در حال دریافت محصولات…</p> : null}
            <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
              {relatedOptions.length ? relatedOptions.map((option) => {
                const active = form.relatedProducts.includes(option.slug);
                return (
                  <button
                    key={option.slug}
                    type="button"
                    onClick={() => toggleRelatedProduct(option.slug)}
                    className={["flex w-full items-center gap-3 rounded-2xl border p-2.5 text-right transition", active ? "border-sky-300 bg-sky-50 shadow-sm" : "border-slate-100 bg-white hover:border-sky-200 hover:bg-sky-50/50"].join(" ")}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-sky-100 text-xs font-black text-sky-700">
                      {option.icon || option.cover ? <img src={option.icon || option.cover} alt={option.name} className="h-full w-full object-cover" /> : option.name.slice(0, 2)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-black text-slate-900">{option.name}</span>
                      <span className="mt-0.5 block truncate text-[11px] font-bold text-slate-400">/{option.slug}</span>
                    </span>
                    <span className={["grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-black", active ? "bg-sky-600 text-white" : "bg-slate-100 text-slate-300"].join(" ")}>{active ? "✓" : "+"}</span>
                  </button>
                );
              }) : !relatedLoading ? <p className="rounded-2xl bg-white p-4 text-center text-xs font-black text-slate-400 ring-1 ring-slate-100">هنوز محصول منتشرشده‌ای برای انتخاب وجود ندارد.</p> : null}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel>وبسایت</FieldLabel>
            <div className="relative">
              <Globe2
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                placeholder="https://myproduct.ir"
                className="w-full rounded-xl border-2 border-slate-200 bg-white pr-9 pl-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
                dir="ltr"
              />
            </div>
          </div>
          <div>
            <FieldLabel>لینک دمو / ویدیو معرفی</FieldLabel>
            <div className="relative">
              <Link2
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="url"
                value={form.demoUrl}
                onChange={(e) => setForm((f) => ({ ...f, demoUrl: e.target.value }))}
                placeholder="https://demo.myproduct.ir"
                className="w-full rounded-xl border-2 border-slate-200 bg-white pr-9 pl-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
                dir="ltr"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <FieldLabel>پلتفرم</FieldLabel>
            <input
              value={form.platform}
              onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
              placeholder="مثلاً وب، اندروید، iOS"
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
            />
          </div>
          <div>
            <FieldLabel>زبان</FieldLabel>
            <input
              value={form.language}
              onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
              placeholder="مثلاً فارسی"
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
            />
          </div>
          <div>
            <FieldLabel>مدل دسترسی</FieldLabel>
            <input
              value={form.accessModel}
              onChange={(e) => setForm((f) => ({ ...f, accessModel: e.target.value }))}
              placeholder="مثلاً رایگان / اشتراکی"
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4">
          <FieldLabel>تاریخ رونمایی (اختیاری)</FieldLabel>
          <input
            type="datetime-local"
            value={form.launchAt}
            onChange={(e) => setForm((f) => ({ ...f, launchAt: e.target.value }))}
            className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
            dir="ltr"
          />
          <p className="mt-1.5 text-xs font-semibold leading-6 text-slate-400">
            اگر تاریخی در آینده بگذاری، محصولت در «رونمایی‌های بعدی» با شمارشِ معکوس نمایش داده می‌شود و کاربران می‌توانند یادآوریِ لانچ فعال کنند.
          </p>
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Step 2 — رسانه ───────────────────────────────────────────────────────

function Step2({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [iconCropFile, setIconCropFile] = useState<File | null>(null);
  const iconUploadInputRef = useRef<HTMLInputElement>(null);
  const coverUploadInputRef = useRef<HTMLInputElement>(null);
  const galleryUploadInputRef = useRef<HTMLInputElement>(null);
  const videoUploadInputRef = useRef<HTMLInputElement>(null);
  const docsUploadInputRef = useRef<HTMLInputElement>(null);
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

  function checkFile(file: File | undefined, rule: UploadRule) {
    if (!file) return false;
    const fileError = validateUploadFile(file, rule);
    if (fileError) {
      setError(fileError);
      return false;
    }
    return true;
  }

  async function uploadCroppedIcon(blob: Blob) {
    const file = new File([blob], "product-icon.jpg", { type: "image/jpeg" });
    if (!checkFile(file, MEDIA_UPLOAD_RULES.icon)) return;
    setBusy("icon");
    setError("");
    try {
      const { url, name } = await uploadToServer(file, "image");
      setForm((f) => ({ ...f, iconImageUrl: url, iconImageName: name }));
      setIconCropFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "آپلود آیکون ناموفق بود.");
    } finally {
      setBusy("");
    }
  }

  async function handleCover(file: File | undefined) {
    const selectedFile = file;
    if (!selectedFile || !checkFile(selectedFile, MEDIA_UPLOAD_RULES.cover)) return;
    setBusy("cover");
    setError("");
    try {
      const { url, name } = await uploadToServer(selectedFile, "image");
      setForm((f) => ({ ...f, coverImageUrl: url, coverImageName: name }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "آپلود تصویر ناموفق بود.");
    } finally {
      setBusy("");
    }
  }

  async function handleGallery(files: File[]) {
    const room = 5 - form.galleryUrls.length;
    if (room <= 0) return;
    const invalid = files.slice(0, room).map((file) => validateUploadFile(file, MEDIA_UPLOAD_RULES.gallery)).find(Boolean);
    if (invalid) { setError(invalid); return; }
    setBusy("gallery");
    setError("");
    try {
      for (const file of files.slice(0, room)) {
        const { url, name } = await uploadToServer(file, "image");
        setForm((f) => ({ ...f, galleryUrls: [...f.galleryUrls, url], galleryNames: [...f.galleryNames, name] }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "آپلود گالری ناموفق بود.");
    } finally {
      setBusy("");
    }
  }

  async function handleVideoFile(file: File | undefined) {
    const selectedFile = file;
    if (!selectedFile || !checkFile(selectedFile, MEDIA_UPLOAD_RULES.video)) return;
    setBusy("video");
    setError("");
    try {
      const { url } = await uploadToServer(selectedFile, "video");
      setForm((f) => ({ ...f, videoFileUrl: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "آپلود ویدیو ناموفق بود.");
    } finally {
      setBusy("");
    }
  }

  async function handleDocs(files: File[]) {
    const invalid = files.map((file) => validateUploadFile(file, MEDIA_UPLOAD_RULES.document)).find(Boolean);
    if (invalid) { setError(invalid); return; }
    setBusy("docs");
    setError("");
    try {
      for (const file of files) {
        const { url, name } = await uploadToServer(file, "document");
        setForm((f) => ({ ...f, documents: [...f.documents, { name, url }] }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "آپلود سند ناموفق بود.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-5" dir="rtl">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">{error}</div>
      ) : null}

      <SectionCard title="آیکون محصول">
        <p className="text-xs text-slate-500 -mt-3">این تصویر در کارت‌های لندینگ و کنار نام محصول نمایش داده می‌شود. تصویر را بعد از انتخاب، داخل کادر جابه‌جا و کراپ کن.</p>
        {iconCropFile ? (
          <SquareImageCropper
            file={iconCropFile}
            busy={busy === "icon"}
            viewport={220}
            output={320}
            title="تنظیم آیکون محصول"
            hint="همین کادر تقریباً نسبت آیکون‌های لندینگ را نشان می‌دهد؛ بخش دلخواه را وسط بیاور."
            confirmLabel="ذخیره آیکون"
            onCancel={() => setIconCropFile(null)}
            onConfirm={(blob) => { void uploadCroppedIcon(blob); }}
          />
        ) : (
          <>
            <button type="button" disabled={busy !== ""} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.icon, () => iconUploadInputRef.current?.click())} className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/50 py-8 cursor-pointer hover:border-[#35108E] hover:bg-violet-50 transition-colors disabled:opacity-60">
              {form.iconImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.iconImageUrl} alt="آیکون محصول" className="h-24 w-24 rounded-[28px] object-cover shadow-lg shadow-violet-100 ring-4 ring-white" />
              ) : (
                <div className="w-16 h-16 rounded-[24px] bg-violet-100 flex items-center justify-center text-[#35108E]">
                  {busy === "icon" ? <Loader2 size={24} className="animate-spin" /> : <ImageIcon size={24} />}
                </div>
              )}
              <p className="text-sm font-bold text-[#18133D]">{busy === "icon" ? "در حال ذخیره آیکون..." : form.iconImageName || "انتخاب تصویر آیکون"}</p>
            </button>
            <input ref={iconUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={busy !== ""} onChange={(e) => { const file = e.target.files?.[0]; if (file && checkFile(file, MEDIA_UPLOAD_RULES.icon)) setIconCropFile(file); e.currentTarget.value = ""; }} />
            {form.iconImageUrl ? (
              <button type="button" onClick={() => setForm((f) => ({ ...f, iconImageUrl: "", iconImageName: "" }))} className="text-xs font-bold text-rose-500 hover:text-rose-700">
                حذف/خالی کردن آیکون
              </button>
            ) : null}
          </>
        )}
      </SectionCard>

      <SectionCard title="تصویر اصلی (Cover)">
        <p className="text-xs text-slate-500 -mt-3">فرمت مجاز: JPG، PNG یا WEBP — حداکثر ۵ مگابایت</p>
        <button type="button" disabled={busy !== ""} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.cover, () => coverUploadInputRef.current?.click())} className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-8 cursor-pointer hover:border-[#35108E] hover:bg-violet-50 transition-colors disabled:opacity-60">
          {form.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.coverImageUrl} alt="کاور" className="h-32 w-auto rounded-xl object-cover" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center">
              {busy === "cover" ? <Loader2 size={22} className="text-[#35108E] animate-spin" /> : <Upload size={22} className="text-[#35108E]" />}
            </div>
          )}
          <p className="text-sm font-bold text-[#18133D]">{busy === "cover" ? "در حال آپلود..." : form.coverImageName || "برای آپلود کلیک کنید"}</p>
        </button>
        <input ref={coverUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={busy !== ""} onChange={(e) => { void handleCover(e.target.files?.[0]); e.currentTarget.value = ""; }} />
        {form.coverImageUrl && (
          <button type="button" onClick={() => setForm((f) => ({ ...f, coverImageUrl: "", coverImageName: "" }))} className="text-xs font-bold text-rose-500 hover:text-rose-700">
            حذف تصویر کاور
          </button>
        )}
      </SectionCard>

      <SectionCard title={`گالری تصاویر (تا ۵ تصویر) — ${form.galleryUrls.length}/۵`}>
        <button type="button" disabled={busy !== "" || form.galleryUrls.length >= 5} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.gallery, () => galleryUploadInputRef.current?.click())} className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-6 cursor-pointer hover:border-[#35108E] hover:bg-violet-50 transition-colors disabled:opacity-60">
          {busy === "gallery" ? <Loader2 size={18} className="text-[#35108E] animate-spin" /> : <ImageIcon size={18} className="text-slate-400" />}
          <span className="text-sm text-slate-500">{busy === "gallery" ? "در حال آپلود..." : "تصاویر اضافی را آپلود کنید"}</span>
        </button>
        <input ref={galleryUploadInputRef} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" disabled={busy !== "" || form.galleryUrls.length >= 5} onChange={(e) => { void handleGallery(Array.from(e.target.files ?? [])); e.currentTarget.value = ""; }} />
        {form.galleryUrls.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mt-2 sm:grid-cols-5">
            {form.galleryUrls.map((url, i) => (
              <div key={url} className="group relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={form.galleryNames[i] ?? "تصویر"} className="h-20 w-full rounded-xl object-cover" />
                <button type="button" onClick={() => setForm((f) => ({ ...f, galleryUrls: f.galleryUrls.filter((_, j) => j !== i), galleryNames: f.galleryNames.filter((_, j) => j !== i) }))} className="group absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-rose-500 text-white shadow">
                  <X size={12} className="transition-transform duration-300 group-hover:rotate-90" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="ویدیوی معرفی (اختیاری)">
        <p className="text-xs text-slate-500 -mt-3">آپلود فایل ویدیو (MP4/WEBM تا ۵۰ مگابایت) یا لینک خارجی</p>
        <button type="button" disabled={busy !== ""} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.video, () => videoUploadInputRef.current?.click())} className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-5 cursor-pointer hover:border-[#35108E] hover:bg-violet-50 transition-colors disabled:opacity-60">
          {busy === "video" ? <Loader2 size={18} className="text-[#35108E] animate-spin" /> : <Video size={18} className="text-slate-400" />}
          <span className="text-sm text-slate-500">{busy === "video" ? "در حال آپلود..." : form.videoFileUrl ? "ویدیو آپلود شد ✓ (برای تغییر کلیک کن)" : "آپلود فایل ویدیو"}</span>
        </button>
        <input ref={videoUploadInputRef} type="file" accept="video/mp4,video/webm" className="hidden" disabled={busy !== ""} onChange={(e) => { void handleVideoFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
        <div className="relative mt-2">
          <Link2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="url" value={form.videoUrl} onChange={(e) => setForm((f) => ({ ...f, videoUrl: e.target.value }))} placeholder="یا لینک آپارات/یوتیوب..." className="w-full rounded-xl border-2 border-slate-200 bg-white pr-9 pl-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none" dir="ltr" />
        </div>
      </SectionCard>

      <SectionCard title="اسناد محصول (اختیاری — PDF)">
        <p className="text-xs text-slate-500 -mt-3">مثلاً کاتالوگ، مستندات یا قرارداد — PDF تا ۱۰ مگابایت</p>
        <button type="button" disabled={busy !== ""} onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.document, () => docsUploadInputRef.current?.click())} className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-5 cursor-pointer hover:border-[#35108E] hover:bg-violet-50 transition-colors disabled:opacity-60">
          {busy === "docs" ? <Loader2 size={18} className="text-[#35108E] animate-spin" /> : <FileText size={18} className="text-slate-400" />}
          <span className="text-sm text-slate-500">{busy === "docs" ? "در حال آپلود..." : "آپلود سند PDF"}</span>
        </button>
        <input ref={docsUploadInputRef} type="file" accept="application/pdf" multiple className="hidden" disabled={busy !== ""} onChange={(e) => { void handleDocs(Array.from(e.target.files ?? [])); e.currentTarget.value = ""; }} />
        {form.documents.length > 0 && (
          <div className="space-y-2 mt-2">
            {form.documents.map((doc, i) => (
              <div key={doc.url} className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-2">
                <a href={doc.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-violet-700">
                  <FileText size={16} /> {doc.name}
                </a>
                <button type="button" onClick={() => setForm((f) => ({ ...f, documents: f.documents.filter((_, j) => j !== i) }))} className="group text-slate-400 hover:text-rose-500">
                  <X size={14} className="transition-transform duration-300 group-hover:rotate-90" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

// ─── Step 3 — ارتباط و خرید ──────────────────────────────────────────────

const CONTACT_OPTIONS: { key: ContactMethod; label: string; icon: LucideIcon; placeholder: string }[] = [
  { key: "email", label: "ایمیل", icon: MessageSquare, placeholder: "info@myproduct.ir" },
  { key: "telegram", label: "تلگرام", icon: Send, placeholder: "@myproduct" },
  { key: "phone", label: "تلفن", icon: Phone, placeholder: "۰۹۱۲۳۴۵۶۷۸۹" },
  { key: "website", label: "وبسایت", icon: Globe2, placeholder: "https://myproduct.ir" },
];

function Step3({
  form,
  setForm,
}: {
  form: FormData;
  setForm: React.Dispatch<React.SetStateAction<FormData>>;
}) {
  function toggleContact(method: ContactMethod) {
    setForm((f) => ({
      ...f,
      contactMethods: f.contactMethods.includes(method)
        ? f.contactMethods.filter((m) => m !== method)
        : [...f.contactMethods, method],
    }));
  }

  return (
    <div className="space-y-5" dir="rtl">
      <SectionCard title="روش‌های ارتباط با سازنده">
        <p className="text-xs text-slate-500 -mt-3">حداقل یک روش ارتباطی انتخاب کنید</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTACT_OPTIONS.map(({ key, label, icon: Icon, placeholder }) => {
            const active = form.contactMethods.includes(key);
            return (
              <div key={key}>
                <button
                  type="button"
                  onClick={() => toggleContact(key)}
                  className={[
                    "w-full flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-sm font-bold transition-all",
                    active
                      ? "border-[#35108E] bg-violet-50 text-[#35108E]"
                      : "border-slate-200 bg-white text-slate-600",
                  ].join(" ")}
                >
                  <div
                    className={[
                      "w-7 h-7 rounded-full flex items-center justify-center",
                      active ? "bg-[#35108E] text-white" : "bg-slate-100",
                    ].join(" ")}
                  >
                    {active ? <Check size={14} /> : <Icon size={14} />}
                  </div>
                  {label}
                </button>
                {active && (
                  <div className="mt-2">
                    <input
                      type="text"
                      value={form[key as keyof FormData] as string}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, [key]: e.target.value }))
                      }
                      placeholder={placeholder}
                      className="w-full rounded-xl border-2 border-violet-200 bg-violet-50 px-4 py-2 text-sm focus:border-[#35108E] focus:outline-none"
                      dir={key === "telegram" || key === "website" ? "ltr" : "rtl"}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard title="خرید و تهیه محصول (اختیاری)">
        <div>
          <FieldLabel>لینک خرید / صفحه فروش</FieldLabel>
          <div className="relative">
            <Link2
              size={16}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="url"
              value={form.purchaseUrl}
              onChange={(e) => setForm((f) => ({ ...f, purchaseUrl: e.target.value }))}
              placeholder="https://myproduct.ir/buy"
              className="w-full rounded-xl border-2 border-slate-200 bg-white pr-9 pl-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
              dir="ltr"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel>قیمت (تومان)</FieldLabel>
            <TextInput
              value={form.price}
              onChange={(v) => setForm((f) => ({ ...f, price: v }))}
              placeholder="مثلاً: ۱۵۰,۰۰۰ یا رایگان"
            />
          </div>
          <div>
            <FieldLabel>توضیح قیمت</FieldLabel>
            <TextInput
              value={form.priceNote}
              onChange={(v) => setForm((f) => ({ ...f, priceNote: v }))}
              placeholder="مثلاً: هزینه اشتراک ماهانه"
            />
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

// ─── Step 4 — بررسی و ارسال ──────────────────────────────────────────────

function ReviewRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-slate-100 last:border-0">
      <span className="text-xs text-slate-500 shrink-0">{label}</span>
      <span className="text-sm font-bold text-[#18133D] text-left break-all">{value}</span>
    </div>
  );
}

function Step4({ form }: { form: FormData }) {
  return (
    <div className="space-y-5" dir="rtl">
      <SectionCard title="اطلاعات اصلی">
        <ReviewRow label="نام محصول" value={form.name} />
        <ReviewRow label="دسته‌بندی" value={form.category} />
        <ReviewRow label="مرحله" value={form.stage} />
        <ReviewRow label="توضیح زیر عنوان" value={form.tagline} />
        <ReviewRow label="توضیح کوتاه" value={form.shortDescription} />
        <ReviewRow label="معرفی کامل محصول" value={form.description} />
        <ReviewRow label="برچسب‌ها" value={form.tags.join("، ") || undefined} />
        <ReviewRow label="نشان‌ها" value={form.badges.map((badge) => badge.title).join("، ") || undefined} />
        <ReviewRow label="محصولات مرتبط" value={form.relatedProducts.join("، ") || undefined} />
        <ReviewRow label="وبسایت" value={form.website} />
        <ReviewRow label="لینک دمو" value={form.demoUrl} />
      </SectionCard>

      <SectionCard title="رسانه">
        <ReviewRow label="آیکون محصول" value={form.iconImageName} />
        <ReviewRow label="تصویر کاور" value={form.coverImageName} />
        <ReviewRow
          label="گالری"
          value={form.galleryNames.length ? `${form.galleryNames.length} تصویر` : undefined}
        />
        <ReviewRow label="لینک ویدیو" value={form.videoUrl} />
      </SectionCard>

      <SectionCard title="ارتباط و خرید">
        {form.contactMethods.map((m) => (
          <ReviewRow
            key={m}
            label={CONTACT_OPTIONS.find((o) => o.key === m)?.label ?? m}
            value={form[m as keyof FormData] as string}
          />
        ))}
        <ReviewRow label="لینک خرید" value={form.purchaseUrl} />
        <ReviewRow label="قیمت" value={form.price} />
        <ReviewRow label="توضیح قیمت" value={form.priceNote} />
      </SectionCard>

      <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-5">
        <p className="text-sm font-bold text-amber-700">
          📋 پس از ارسال، تیم رواج محصول شما را بررسی می‌کند. معمولاً ظرف ۲ تا ۳ روز کاری پاسخ
          دریافت می‌کنید.
        </p>
      </div>
    </div>
  );
}

// ─── Reusable Form ─────────────────────────────────────────────────────────

/**
 * فرم چندمرحله‌ای ثبت محصول.
 * - embedded=false → استفاده مستقل (در صفحه‌ی اختصاصی، با هدر/فوتر اطراف از خود صفحه).
 * - embedded=true  → استفاده داخل داشبورد /me (بدون پس‌زمینه‌ی تمام‌صفحه).
 */
export default function ProductSubmitForm({ embedded = false }: { embedded?: boolean }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function canNext(): boolean {
    if (step === 0) return !!(form.name && form.category && form.tagline && form.shortDescription && form.description);
    if (step === 1) return true;
    if (step === 2) return form.contactMethods.length > 0;
    return true;
  }

  function handleNext() {
    if (step < STEPS.length - 1) setStep((s) => s + 1);
  }

  function handleBack() {
    if (step > 0) setStep((s) => s - 1);
  }

  async function handleSubmit() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        const message = data.message || "ثبت محصول ناموفق بود.";
        setError(message);
        return;
      }
      showDashboardToast({ type: "success", title: "محصول ثبت شد", description: "محصولت برای بررسی و انتشار ثبت شد." });
      setSubmitted(true);
    } catch {
      const message = "ثبت محصول ناموفق بود. اتصال اینترنت را بررسی کن.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  const wrapperClass = embedded
    ? "w-full"
    : "min-h-screen bg-[#f9f7fe] py-10 px-4";

  if (submitted) {
    return (
      <div className={embedded ? "w-full" : "min-h-screen bg-[#f9f7fe] flex items-center justify-center px-4 py-20"}>
        <div className="max-w-md w-full mx-auto text-center space-y-6" dir="rtl">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
            <Check size={36} className="text-emerald-600" />
          </div>
          <h1 className="text-2xl font-black text-[#18133D]">محصول با موفقیت ثبت شد!</h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            تیم رواج محصول شما را بررسی می‌کند. نتیجه را در داشبورد پیگیری کنید.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/me?view=products"
              className="px-6 py-3 rounded-2xl bg-[#35108E] text-white font-bold text-sm hover:bg-[#18133D] transition-colors"
            >
              محصولات من
            </Link>
            <button
              onClick={() => {
                setSubmitted(false);
                setStep(0);
                setForm(INITIAL_FORM);
              }}
              className="px-6 py-3 rounded-2xl border-2 border-[#35108E] text-[#35108E] font-bold text-sm hover:bg-violet-50 transition-colors"
            >
              ثبت محصول جدید
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={wrapperClass}>
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 text-center" dir="rtl">
          <Link
            href="/me?view=products"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#35108E] mb-4"
          >
            <ArrowRight size={16} />
            بازگشت به محصولات من
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-[#18133D]">ثبت محصول جدید</h1>
          <p className="text-slate-500 text-sm mt-1">
            اطلاعات محصول ایرانی‌ات رو وارد کن تا منتشرش کنیم
          </p>
        </div>

        <StepBar step={step} />

        <div className="mb-8">
          {step === 0 && <Step1 form={form} setForm={setForm} />}
          {step === 1 && <Step2 form={form} setForm={setForm} />}
          {step === 2 && <Step3 form={form} setForm={setForm} />}
          {step === 3 && <Step4 form={form} />}
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600" dir="rtl">
            {error}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3" dir="rtl">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 0}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl border-2 border-slate-200 text-slate-600 font-bold text-sm hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowLeft size={16} />
            قبلی
          </button>

          <span className="text-xs text-slate-400 font-bold">
            مرحله {step + 1} از {STEPS.length}
          </span>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              disabled={!canNext()}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#35108E] text-white font-bold text-sm hover:bg-[#18133D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              بعدی
              <ArrowRight size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition-colors disabled:opacity-60"
            >
              <Send size={16} />
              {loading ? "در حال ارسال..." : "ارسال برای بررسی"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
