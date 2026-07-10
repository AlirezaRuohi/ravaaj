"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileText,
  Gift,
  Heart,
  Image as ImageIcon,
  Images,
  Info,
  Loader2,
  Rocket,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type FundingModel = "all-or-nothing" | "keep-what-you-raise";
type CampaignType = "pre-access" | "pre-order" | "reward";

type CampaignSubmitFormProps = {
  embedded?: boolean;
  backHref?: string;
  successPrimaryHref?: string;
  successPrimaryLabel?: string;
  successSecondaryHref?: string;
  successSecondaryLabel?: string;
  needSlug?: string;
};

interface Reward {
  id: number;
  title: string;
  minAmount: string;
  description: string;
  limit: string;
}

interface CampaignMediaItem {
  id: string;
  type: "image" | "video";
  src: string;
  title: string;
  alt: string;
  poster?: string;
}

interface CampaignForm {
  title: string;
  slug: string;
  subtitle: string;
  category: string;
  stage: string;
  gift: string;
  coverImageUrl: string;
  coverImageName: string;
  gallery: CampaignMediaItem[];
  videoUrl: string;
  videoName: string;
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
  gallery: [],
  videoUrl: "",
  videoName: "",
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

const CAMPAIGN_TYPES: { key: CampaignType; label: string; description: string; icon: LucideIcon }[] = [
  { key: "pre-access", label: "پیش‌دسترسی / Founder Pass", description: "حامیان زودتر از بقیه به نسخه اولیه یا بتای محصول دسترسی می‌گیرند.", icon: Rocket },
  { key: "pre-order", label: "پیش‌فروش محصول", description: "کاربران محصول را پیش‌خرید می‌کنند و پس از تولید دریافت می‌کنند.", icon: CalendarCheck },
  { key: "reward", label: "پاداش مصرفی", description: "حامیان در ازای حمایت، پاداش مصرفی مثل تخفیف یا اعتبار خرید می‌گیرند.", icon: Heart },
];

const FUNDING_MODELS: { key: FundingModel; label: string; description: string }[] = [
  { key: "all-or-nothing", label: "همه یا هیچ", description: "اگر همراهی به حد نصاب نرسد، پرداخت‌ها به حامیان بازگردانده می‌شود." },
  { key: "keep-what-you-raise", label: "هر مقداری که جمع شد", description: "صرف‌نظر از رسیدن به حد نصاب، مبلغ جمع‌شده پس از تأیید رواج تسویه می‌شود." },
];

const STAGE_OPTIONS = ["ایده", "نمونه اولیه", "دموی آماده", "بتا", "در حال ساخت"];
const DURATION_OPTIONS = ["15", "30", "45", "60"];

const STEPS = [
  { label: "معرفی همراهی", description: "عنوان، دسته، مرحله و کاور", icon: Rocket },
  { label: "مدل و هدف", description: "نوع همراهی، هدف مالی و زمان", icon: CalendarCheck },
  { label: "روایت و هدیه", description: "Pitch، ریسک‌ها، هدیه و شبا", icon: Gift },
  { label: "بررسی و ارسال", description: "مرور نهایی و قوانین", icon: CheckCircle2 },
] as const;

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="mb-2 block text-right text-xs font-black text-slate-800 sm:text-sm">
      {children}
      {required ? <span className="mr-1 text-rose-500">*</span> : null}
    </label>
  );
}

function FieldHint({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-xs font-bold leading-6 text-slate-400">{children}</p>;
}

function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  type = "text",
  dir = "rtl",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
  dir?: "rtl" | "ltr";
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      className={cn(
        "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100",
        dir === "ltr" ? "text-left" : "text-right",
      )}
      dir={dir}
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
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
        dir="rtl"
      />
      {maxLength ? <span className="absolute bottom-3 left-4 text-[11px] font-bold text-slate-400">{value.length}/{maxLength}</span> : null}
    </div>
  );
}

function SelectInput({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: string[] }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 text-right text-sm font-bold text-slate-800 outline-none transition hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
      >
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

function AmountInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, ""))}
        placeholder={placeholder}
        className="h-12 w-full rounded-2xl border border-slate-200 bg-white py-3 pl-20 pr-4 text-right text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
        dir="rtl"
      />
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">تومان</span>
    </div>
  );
}

function SectionCard({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[1.6rem] border border-slate-200 bg-white p-4 shadow-[0_16px_48px_rgba(15,23,42,0.05)] sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        {icon ? <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">{icon}</span> : null}
        <div>
          <h2 className="text-base font-black text-slate-950 sm:text-lg">{title}</h2>
          {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function StepBar({ step, onStepClick, canNavigateTo }: { step: number; onStepClick: (step: number) => void; canNavigateTo: (step: number) => boolean }) {
  return (
    <nav aria-label="مراحل ثبت همراهی" dir="rtl">
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((item, index) => {
          const active = index === step;
          const available = canNavigateTo(index);
          const done = index < step;
          const Icon = item.icon;
          return (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => available && onStepClick(index)}
                disabled={!available}
                className={cn(
                  "group flex h-full w-full items-center gap-3 rounded-3xl border p-3 text-right transition duration-300",
                  active ? "border-violet-200 bg-violet-50 shadow-[0_16px_36px_rgba(124,58,237,0.10)]" : "border-slate-200 bg-white/80 hover:border-violet-100 hover:bg-white",
                  !available ? "cursor-not-allowed opacity-45" : "",
                )}
              >
                <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl border transition", active ? "border-violet-500 bg-violet-600 text-white" : done ? "border-violet-200 bg-violet-50 text-violet-700" : "border-slate-200 bg-white text-slate-400 group-hover:text-violet-600")}>
                  {done && !active ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" />}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-sm font-black", active ? "text-violet-700" : "text-slate-700")}>{item.label}</span>
                  <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-400">{item.description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function RewardsManager({ rewards, setRewards }: { rewards: Reward[]; setRewards: (rewards: Reward[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Omit<Reward, "id">>({ title: "", minAmount: "", description: "", limit: "" });

  function saveReward() {
    if (!draft.title.trim() || !draft.minAmount.trim()) return;
    setRewards([...rewards, { ...draft, title: draft.title.trim(), minAmount: draft.minAmount.trim(), id: Date.now() }]);
    setDraft({ title: "", minAmount: "", description: "", limit: "" });
    setAdding(false);
  }

  return (
    <div className="space-y-3">
      {rewards.length ? (
        <div className="space-y-2">
          {rewards.map((reward) => (
            <div key={reward.id} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-sm font-black text-slate-900">{reward.title}</p>
                <p className="mt-1 text-xs font-bold text-slate-500">
                  حداقل {Number(reward.minAmount).toLocaleString("fa-IR")} تومان{reward.limit ? ` — ${Number(reward.limit).toLocaleString("fa-IR")} عدد` : ""}
                </p>
                {reward.description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{reward.description}</p> : null}
              </div>
              <button type="button" onClick={() => setRewards(rewards.filter((item) => item.id !== reward.id))} className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-100 transition hover:bg-rose-50 hover:text-rose-500">
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {adding ? (
        <div className="rounded-3xl border border-violet-200 bg-violet-50/70 p-4 ring-1 ring-violet-100">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required>عنوان هدیه</FieldLabel>
              <TextInput value={draft.title} onChange={(title) => setDraft((current) => ({ ...current, title }))} placeholder="مثلاً دسترسی زودهنگام" />
            </div>
            <div>
              <FieldLabel required>حداقل مبلغ</FieldLabel>
              <AmountInput value={draft.minAmount} onChange={(minAmount) => setDraft((current) => ({ ...current, minAmount }))} placeholder="۵۰۰۰۰" />
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_160px]">
            <div>
              <FieldLabel>توضیح هدیه</FieldLabel>
              <TextInput value={draft.description} onChange={(description) => setDraft((current) => ({ ...current, description }))} placeholder="حامی چه چیزی دریافت می‌کند؟" />
            </div>
            <div>
              <FieldLabel>محدودیت تعداد</FieldLabel>
              <TextInput value={draft.limit} onChange={(limit) => setDraft((current) => ({ ...current, limit: limit.replace(/\D/g, "") }))} placeholder="۵۰" dir="ltr" />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={saveReward} disabled={!draft.title || !draft.minAmount} className="inline-flex h-11 items-center justify-center rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300">
              ذخیره هدیه
            </button>
            <button type="button" onClick={() => setAdding(false)} className="inline-flex h-11 items-center justify-center rounded-2xl bg-white px-4 text-xs font-black text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50">
              انصراف
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-200 bg-violet-50/60 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-50">
          <Gift className="h-4 w-4" /> افزودن هدیه همراهی
        </button>
      )}
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-100">
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-black leading-7 text-slate-800">{value || "—"}</p>
    </div>
  );
}

function CampaignMiniPreview({ form, completion }: { form: CampaignForm; completion: number }) {
  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-white/15 bg-white/10 p-3 text-right shadow-2xl shadow-violet-950/20 backdrop-blur">
      <div className="relative h-28 overflow-hidden rounded-2xl bg-gradient-to-br from-violet-400/30 via-fuchsia-300/20 to-white/10">
        {form.coverImageUrl ? <img src={form.coverImageUrl} alt="پیش‌نمایش همراهی" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-violet-200"><Rocket className="h-9 w-9" /></div>}
        <span className="absolute right-2.5 top-2.5 rounded-full bg-slate-950/55 px-2.5 py-1 text-[9px] font-black text-white backdrop-blur">{form.stage}</span>
      </div>
      <p className="mt-3 line-clamp-1 text-sm font-black text-white">{form.title.trim() || "عنوان همراهی"}</p>
      <p className="mt-1 line-clamp-2 min-h-10 text-[10px] font-bold leading-5 text-violet-100/75">{form.subtitle.trim() || form.pitch.trim() || "خلاصه‌ای روشن از چیزی که می‌سازی و ارزشی که همراه دریافت می‌کند."}</p>
      <div className="mt-3 flex items-center justify-between text-[10px] font-black text-violet-100"><span>کامل بودن فرم</span><span>{completion.toLocaleString("fa-IR")}٪</span></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-l from-fuchsia-300 to-emerald-300 transition-all duration-500" style={{ width: `${completion}%` }} /></div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[9px] font-black"><span className="rounded-xl bg-white/10 px-2 py-2 text-violet-100">{form.category || "دسته‌بندی"}</span><span className="rounded-xl bg-white/10 px-2 py-2 text-violet-100">{form.goalAmount ? `${Number(form.goalAmount).toLocaleString("fa-IR")} تومان` : "هدف مالی"}</span></div>
    </div>
  );
}

export default function CampaignSubmitForm({
  embedded = false,
  backHref = "/me?view=campaigns",
  successPrimaryHref = "/me?view=campaigns",
  successPrimaryLabel = "همراهی‌های من",
  successSecondaryHref = "/hamrahi",
  successSecondaryLabel = "مشاهده همراهی‌ها",
  needSlug: needSlugProp,
}: CampaignSubmitFormProps) {
  const [form, setForm] = useState<CampaignForm>(INITIAL);
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [error, setError] = useState("");
  const sourceNeedSlug = (needSlugProp ?? "").trim();
  const topRef = useRef<HTMLDivElement>(null);
  const formCompletion = useMemo(() => {
    const checks = [form.title.trim(), form.subtitle.trim(), form.category.trim(), form.coverImageUrl.trim(), form.goalAmount, form.pitch.trim().length >= 30, form.bankAccountIban.trim(), form.rewards.length || form.gift.trim()];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form]);


  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function patch(patchValue: Partial<CampaignForm>) {
    setForm((current) => ({ ...current, ...patchValue }));
  }

  function canCompleteStep(target: number = step): boolean {
    if (target === 0) return Boolean(form.title.trim());
    if (target === 1) return Boolean(form.campaignType && form.goalAmount && form.durationDays);
    if (target === 2) return Boolean(form.pitch.trim().length >= 30 && form.bankAccountIban.trim());
    return canCompleteStep(0) && canCompleteStep(1) && canCompleteStep(2) && form.agreeTerms;
  }

  function canNavigateTo(target: number): boolean {
    if (target <= step) return true;
    if (target === 1) return canCompleteStep(0);
    if (target === 2) return canCompleteStep(0) && canCompleteStep(1);
    if (target === 3) return canCompleteStep(0) && canCompleteStep(1) && canCompleteStep(2);
    return false;
  }

  function changeStep(next: number) {
    if (next < 0 || next >= STEPS.length || !canNavigateTo(next)) return;
    setStep(next);
    window.setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function isValid(): boolean {
    return canCompleteStep(3);
  }

  async function uploadCover(file?: File | null) {
    if (!file) return;
    setUploadError("");
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      fd.append("usage", "cover");
      const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
      const data = await res.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
      if (!res.ok) {
        setUploadError(data.message || "آپلود تصویر ناموفق بود.");
        return;
      }
      patch({ coverImageUrl: data.url ?? "", coverImageName: data.name ?? file.name });
    } catch {
      setUploadError("آپلود تصویر ناموفق بود.");
    } finally {
      setUploadingCover(false);
    }
  }

  async function uploadGalleryImages(files?: FileList | null) {
    const selected = Array.from(files ?? []).slice(0, Math.max(0, 8 - form.gallery.filter((item) => item.type === "image").length));
    if (!selected.length) return;
    setUploadError("");
    setUploadingGallery(true);
    try {
      const uploaded: CampaignMediaItem[] = [];
      for (const file of selected) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("kind", "image");
        fd.append("usage", "gallery");
        fd.append("title", file.name.replace(/\.[^.]+$/, ""));
        const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
        const data = await res.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
        if (!res.ok || !data.url) {
          setUploadError(data.message || `آپلود ${file.name} ناموفق بود.`);
          continue;
        }
        const title = data.name || file.name;
        uploaded.push({ id: `image-${Date.now()}-${uploaded.length}`, type: "image", src: data.url, title, alt: title });
      }
      if (uploaded.length) patch({ gallery: [...form.gallery, ...uploaded].slice(0, 9) });
    } catch {
      setUploadError("آپلود تصاویر گالری ناموفق بود.");
    } finally {
      setUploadingGallery(false);
    }
  }

  async function uploadVideo(file?: File | null) {
    if (!file) return;
    setUploadError("");
    setUploadingVideo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "video");
      fd.append("usage", "video");
      fd.append("title", file.name.replace(/\.[^.]+$/, ""));
      const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
      const data = await res.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
      if (!res.ok || !data.url) {
        setUploadError(data.message || "آپلود ویدیو ناموفق بود.");
        return;
      }
      const title = data.name || file.name;
      const videoItem: CampaignMediaItem = { id: `video-${Date.now()}`, type: "video", src: data.url, poster: form.coverImageUrl || undefined, title, alt: title };
      patch({
        videoUrl: data.url,
        videoName: title,
        gallery: [...form.gallery.filter((item) => item.type !== "video"), videoItem],
      });
    } catch {
      setUploadError("آپلود ویدیو ناموفق بود.");
    } finally {
      setUploadingVideo(false);
    }
  }

  function removeMedia(id: string) {
    const target = form.gallery.find((item) => item.id === id);
    patch({
      gallery: form.gallery.filter((item) => item.id !== id),
      ...(target?.type === "video" ? { videoUrl: "", videoName: "" } : {}),
    });
  }

  async function handleSubmit() {
    if (!isValid()) {
      setError("اطلاعات ضروری همراهی کامل نیست.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: form.title.trim(),
          slug: form.slug.trim() || undefined,
          subtitle: form.subtitle.trim() || undefined,
          summary: form.subtitle.trim() || form.whyNow.trim() || undefined,
          description: form.pitch.trim(),
          category: form.category.trim() || undefined,
          stage: form.stage.trim() || undefined,
          gift: form.gift.trim() || form.rewards[0]?.title || undefined,
          image: form.coverImageUrl.trim() || undefined,
          gallery: form.gallery,
          videoUrl: form.videoUrl.trim() || undefined,
          videoPosterUrl: form.coverImageUrl.trim() || undefined,
          durationDays: Number((form.durationDays || "").replace(/\D/g, "")) || undefined,
          type: "hamrahi",
          campaignType: form.campaignType,
          fundingModel: form.fundingModel,
          targetAmount: Number((form.goalAmount || "").replace(/\D/g, "")) || undefined,
          minPledge: Number((form.minPledge || "").replace(/\D/g, "")) || undefined,
          refundPolicy: form.risks.trim() || undefined,
          whyNow: form.whyNow.trim() || undefined,
          rewards: form.rewards,
          productId: form.productId.trim() || undefined,
          bankAccountIban: form.bankAccountIban.trim() || undefined,
          needSlug: sourceNeedSlug || undefined,
        }),
      });
      const data = await res.json().catch(() => ({})) as { message?: string };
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

  if (submitted) {
    return (
      <div className={embedded ? "w-full pt-10 sm:pt-16" : "min-h-screen bg-slate-50 px-4 py-20 sm:py-24"}>
        <div className="mx-auto max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)]" dir="rtl">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-10 w-10" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">درخواست همراهی ارسال شد</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">تیم رواج همراهی را بررسی می‌کند و بعد از تأیید، صفحه همراهی منتشر می‌شود.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link href={successPrimaryHref} className="inline-flex h-12 items-center justify-center rounded-2xl bg-violet-700 text-sm font-black text-white transition hover:bg-violet-800">
              {successPrimaryLabel}
            </Link>
            {successSecondaryHref ? (
              <Link href={successSecondaryHref} className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50">
                {successSecondaryLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "w-full pt-4 sm:pt-5" : "min-h-screen bg-slate-50 px-4 pb-10 pt-14 sm:pt-16"}>
      <div ref={topRef} className="mx-auto mt-3 w-full max-w-6xl scroll-mt-24 sm:mt-4" dir="rtl">
        <div className="relative mb-7 overflow-hidden rounded-[2.25rem] border border-violet-900/20 bg-gradient-to-br from-violet-950 via-violet-900 to-fuchsia-900 px-4 py-6 shadow-[0_28px_90px_rgba(76,29,149,0.22)] sm:px-7 sm:py-8">
          <div className="absolute -left-16 -top-20 h-56 w-56 rounded-full bg-fuchsia-400/15 blur-3xl" />
          <div className="absolute -bottom-24 right-1/3 h-52 w-52 rounded-full bg-sky-300/10 blur-3xl" />
          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
            <div className="text-right text-white">
              <Link href={backHref} className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-black text-violet-100 backdrop-blur transition hover:bg-white/15 hover:text-white">
                <ArrowRight className="h-4 w-4" /> بازگشت به مدیریت همراهی‌ها
              </Link>
              <p className="text-[11px] font-black text-fuchsia-200">از یک دعوت روشن تا یک همراهی قابل اعتماد</p>
              <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">ساخت صفحه همراهی</h1>
              <p className="mt-3 max-w-2xl text-sm font-bold leading-7 text-violet-100/75">روایت، هدف مالی، رسانه‌ها و هدیه‌ها را همان‌طور وارد کن که بعد از تأیید در صفحه جزئیات همراهی دیده می‌شوند.</p>
              <div className="mt-5 rounded-2xl border border-amber-200/20 bg-amber-300/10 px-4 py-3 text-right text-xs font-bold leading-6 text-amber-100 backdrop-blur">
                <ShieldCheck className="ml-1 inline h-4 w-4 text-amber-300" /> همراهی در رواج سرمایه‌گذاری نیست؛ سود، سهم یا بازده مالی ایجاد نمی‌کند و فقط پاداش مصرفی مشخص دارد.
              </div>
              {sourceNeedSlug ? <div className="mt-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right text-xs font-black leading-6 text-violet-50 backdrop-blur">این همراهی پس از انتشار به نیاز «{sourceNeedSlug}» متصل می‌شود. slug نیاز هنگام ثبت اعتبارسنجی خواهد شد.</div> : null}
            </div>
            <CampaignMiniPreview form={form} completion={formCompletion} />
          </div>
          <div className="relative mt-7"><StepBar step={step} onStepClick={changeStep} canNavigateTo={canNavigateTo} /></div>
        </div>

        <div className="rounded-[2rem] border border-violet-100 bg-gradient-to-b from-white to-violet-50/25 p-3 shadow-[0_24px_80px_rgba(76,29,149,0.07)] sm:p-5">
          {step === 0 ? (
            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <SectionCard title="معرفی همراهی" description="اطلاعات اصلی که روی کارت و صفحه همراهی دیده می‌شود." icon={<Rocket className="h-5 w-5" />}>
                <div>
                  <FieldLabel required>عنوان همراهی</FieldLabel>
                  <TextInput value={form.title} onChange={(title) => patch({ title })} placeholder="مثلاً: پنل مدیریت سفارش فروشگاه‌های اینستاگرامی" maxLength={120} />
                </div>
                <SlugField name={form.title} value={form.slug} onChange={(slug) => patch({ slug })} segment="hamrahi" />
                <div>
                  <FieldLabel>زیرعنوان کوتاه</FieldLabel>
                  <TextInput value={form.subtitle} onChange={(subtitle) => patch({ subtitle })} placeholder="یک خط کوتاه برای زیر عنوان" maxLength={120} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel>دسته‌بندی</FieldLabel>
                    <TextInput value={form.category} onChange={(category) => patch({ category })} placeholder="مثلاً فروشگاه، آموزش، سلامت" />
                  </div>
                  <div>
                    <FieldLabel>مرحله ساخت</FieldLabel>
                    <SelectInput value={form.stage} onChange={(stage) => patch({ stage })} options={STAGE_OPTIONS} />
                  </div>
                </div>
                <div>
                  <FieldLabel>هدیه اصلی همراهی</FieldLabel>
                  <TextInput value={form.gift} onChange={(gift) => patch({ gift })} placeholder="مثلاً ۳ ماه استفاده رایگان پس از انتشار" maxLength={120} />
                  <FieldHint>اگر خالی باشد، از عنوان اولین هدیه در مرحله سوم استفاده می‌شود.</FieldHint>
                </div>
              </SectionCard>

              <SectionCard title="کاور همراهی" description="می‌توانی تصویر را آپلود کنی یا لینک مستقیم بدهی." icon={<ImageIcon className="h-5 w-5" />}>
                <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-3">
                  {form.coverImageUrl ? (
                    <div className="mb-3 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                      <img src={form.coverImageUrl} alt="تصویر همراهی" className="h-48 w-full object-cover" />
                    </div>
                  ) : (
                    <div className="mb-3 grid h-36 place-items-center rounded-2xl bg-white text-center text-xs font-bold leading-6 text-slate-400 ring-1 ring-slate-100">
                      تصویر اختیاری است؛ اگر خالی باشد از تصویر پیش‌فرض همراهی استفاده می‌شود.
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black text-white transition", uploadingCover ? "bg-slate-400" : "bg-violet-700 hover:bg-violet-800")}>
                      {uploadingCover ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {uploadingCover ? "در حال آپلود…" : form.coverImageUrl ? "تغییر تصویر" : "بارگذاری تصویر"}
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploadingCover} onChange={(event) => { void uploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                    </label>
                    {form.coverImageUrl ? (
                      <button type="button" onClick={() => patch({ coverImageUrl: "", coverImageName: "" })} className="inline-flex items-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 py-2.5 text-xs font-black text-rose-600 transition hover:bg-rose-50">
                        <X className="h-4 w-4" /> حذف تصویر
                      </button>
                    ) : null}
                  </div>
                  {form.coverImageName ? <p className="mt-2 text-xs font-bold text-slate-500">{form.coverImageName}</p> : null}
                  {uploadError ? <p className="mt-2 text-xs font-bold text-rose-500">{uploadError}</p> : null}
                </div>
                <div>
                  <FieldLabel>یا لینک تصویر کاور</FieldLabel>
                  <TextInput value={form.coverImageUrl} onChange={(coverImageUrl) => patch({ coverImageUrl })} placeholder="https://… یا /images/hamrahi/..." type="url" dir="ltr" />
                </div>
              </SectionCard>

              <SectionCard title="گالری و ویدیو" description="تصاویر و ویدیویی که در صفحه جزئیات همراهی نمایش داده می‌شوند." icon={<Images className="h-5 w-5" />}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className={cn("inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-black text-white transition", uploadingGallery ? "bg-slate-400" : "bg-violet-700 hover:bg-violet-800")}>
                    {uploadingGallery ? <Loader2 className="h-4 w-4 animate-spin" /> : <Images className="h-4 w-4" />}
                    {uploadingGallery ? "در حال آپلود تصاویر…" : "آپلود تصاویر گالری"}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="hidden" disabled={uploadingGallery} onChange={(event) => { void uploadGalleryImages(event.target.files); event.currentTarget.value = ""; }} />
                  </label>
                  <label className={cn("inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-black text-white transition", uploadingVideo ? "bg-slate-400" : "bg-slate-900 hover:bg-slate-800")}>
                    {uploadingVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
                    {uploadingVideo ? "در حال آپلود ویدیو…" : form.videoUrl ? "تغییر ویدیو" : "آپلود ویدیو معرفی"}
                    <input type="file" accept="video/mp4,video/webm" className="hidden" disabled={uploadingVideo} onChange={(event) => { void uploadVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                  </label>
                </div>
                <FieldHint>حداکثر ۸ تصویر و یک ویدیو. ویدیوهای MP4/WEBM تا ۸۰ مگابایت پشتیبانی می‌شوند.</FieldHint>
                {form.gallery.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {form.gallery.map((item) => (
                      <div key={item.id} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                        <div className="aspect-video bg-slate-100">
                          {item.type === "video" ? (
                            <video src={item.src} poster={item.poster} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                          ) : (
                            <img src={item.src} alt={item.alt} className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="inline-flex min-w-0 items-center gap-1 text-xs font-black text-slate-600">
                            {item.type === "video" ? <Video className="h-3.5 w-3.5 shrink-0 text-violet-600" /> : <ImageIcon className="h-3.5 w-3.5 shrink-0 text-violet-600" />}
                            <span className="truncate">{item.title}</span>
                          </span>
                          <button type="button" onClick={() => removeMedia(item.id)} className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-100 transition hover:bg-rose-50 hover:text-rose-500" aria-label="حذف رسانه">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs font-bold leading-6 text-slate-400">
                    هنوز تصویر یا ویدیویی برای گالری اضافه نشده است.
                  </div>
                )}
              </SectionCard>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
              <SectionCard title="نوع همراهی" description="نوع پاداش یا دسترسی‌ای که حامی دریافت می‌کند." icon={<Heart className="h-5 w-5" />}>
                <div className="grid gap-3">
                  {CAMPAIGN_TYPES.map(({ key, label, description, icon: Icon }) => {
                    const active = form.campaignType === key;
                    return (
                      <button key={key} type="button" onClick={() => patch({ campaignType: key })} className={cn("flex items-start gap-3 rounded-2xl border p-4 text-right transition", active ? "border-violet-300 bg-violet-50 text-violet-800 ring-1 ring-violet-100" : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/40")}>
                        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", active ? "bg-violet-600 text-white" : "bg-slate-50 text-slate-400")}><Icon className="h-5 w-5" /></span>
                        <span>
                          <span className="block text-sm font-black">{label}</span>
                          <span className="mt-1 block text-xs font-bold leading-6 opacity-75">{description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </SectionCard>

              <SectionCard title="هدف مالی و بازه زمانی" description="عددها با احتیاط و شفافیت نمایش داده می‌شوند." icon={<CalendarCheck className="h-5 w-5" />}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required>هدف مالی</FieldLabel>
                    <AmountInput value={form.goalAmount} onChange={(goalAmount) => patch({ goalAmount })} placeholder="۵۰۰۰۰۰۰۰" />
                  </div>
                  <div>
                    <FieldLabel>حداقل مبلغ حمایت</FieldLabel>
                    <AmountInput value={form.minPledge} onChange={(minPledge) => patch({ minPledge })} placeholder="۵۰۰۰۰" />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required>مدت زمان همراهی</FieldLabel>
                    <SelectInput value={form.durationDays} onChange={(durationDays) => patch({ durationDays })} options={DURATION_OPTIONS} />
                    <FieldHint>{Number(form.durationDays).toLocaleString("fa-IR")} روز</FieldHint>
                  </div>
                  <div>
                    <FieldLabel>شناسه محصول مرتبط</FieldLabel>
                    <TextInput value={form.productId} onChange={(productId) => patch({ productId })} placeholder="اختیاری؛ اگر محصول قبلاً ثبت شده" dir="ltr" />
                  </div>
                </div>
                <div>
                  <FieldLabel required>مدل تسویه</FieldLabel>
                  <div className="grid gap-3">
                    {FUNDING_MODELS.map(({ key, label, description }) => {
                      const active = form.fundingModel === key;
                      return (
                        <button key={key} type="button" onClick={() => patch({ fundingModel: key })} className={cn("flex items-start gap-3 rounded-2xl border p-3 text-right transition", active ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white hover:border-violet-200 hover:bg-violet-50/40")}>
                          <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", active ? "border-violet-700 bg-violet-700" : "border-slate-300")}>{active ? <Check className="h-3 w-3 text-white" /> : null}</span>
                          <span>
                            <span className="block text-sm font-black text-slate-900">{label}</span>
                            <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">{description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <SectionCard title="معرفی کمپین" description="متن اصلی صفحه همراهی؛ باید شفاف و قابل اعتماد باشد." icon={<FileText className="h-5 w-5" />}>
                <div>
                  <FieldLabel required>توضیح کمپین / Pitch</FieldLabel>
                  <TextArea value={form.pitch} onChange={(pitch) => patch({ pitch })} placeholder="چه چیزی می‌خواهی بسازی و حمایت اولیه دقیقاً چطور به ساخت آن کمک می‌کند؟" rows={7} maxLength={2000} />
                  <FieldHint>حداقل ۳۰ کاراکتر؛ از واژه‌های سود، سهم، تضمین بازده و سرمایه‌گذاری استفاده نکن.</FieldHint>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel>چرا الان؟</FieldLabel>
                    <TextArea value={form.whyNow} onChange={(whyNow) => patch({ whyNow })} placeholder="چه نیازی باعث شده الان این همراهی را شروع کنی؟" rows={4} maxLength={600} />
                  </div>
                  <div>
                    <FieldLabel>ریسک‌ها و چالش‌ها</FieldLabel>
                    <TextArea value={form.risks} onChange={(risks) => patch({ risks })} placeholder="چه ریسک‌هایی وجود دارد و چطور مدیریت می‌شوند؟" rows={4} maxLength={600} />
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="هدیه و اطلاعات تسویه" description="هدیه مصرفی برای حامی و شبا برای بررسی مالی." icon={<Gift className="h-5 w-5" />}>
                <div>
                  <FieldLabel>هدیه‌های همراهی</FieldLabel>
                  <RewardsManager rewards={form.rewards} setRewards={(rewards) => patch({ rewards })} />
                </div>
                <div>
                  <FieldLabel required>شماره شبا</FieldLabel>
                  <TextInput value={form.bankAccountIban} onChange={(bankAccountIban) => patch({ bankAccountIban: bankAccountIban.replace(/\s/g, "") })} placeholder="IR..." maxLength={26} dir="ltr" />
                  <FieldHint>شبا باید متعلق به صاحب حساب/سازنده باشد و برای بررسی مالی استفاده می‌شود.</FieldHint>
                </div>
                <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-xs font-bold leading-6 text-sky-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  تسویه فقط بعد از بررسی، تحقق شرایط و رعایت قوانین همراهی انجام می‌شود.
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <SectionCard title="خلاصه همراهی" description="قبل از ارسال برای بررسی، اطلاعات کلیدی را مرور کن." icon={<Eye className="h-5 w-5" />}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ReviewItem label="عنوان" value={form.title} />
                  <ReviewItem label="نوع" value={CAMPAIGN_TYPES.find((item) => item.key === form.campaignType)?.label} />
                  <ReviewItem label="هدف مالی" value={form.goalAmount ? `${Number(form.goalAmount).toLocaleString("fa-IR")} تومان` : "—"} />
                  <ReviewItem label="مدت" value={`${Number(form.durationDays).toLocaleString("fa-IR")} روز`} />
                  <ReviewItem label="مرحله ساخت" value={form.stage} />
                  <ReviewItem label="هدیه اصلی" value={form.gift || form.rewards[0]?.title} />
                  <ReviewItem label="رسانه‌ها" value={`${form.gallery.filter((item) => item.type === "image").length.toLocaleString("fa-IR")} تصویر${form.videoUrl ? " + ویدیو" : ""}`} />
                </div>
                <ReviewItem label="Pitch" value={form.pitch} />
              </SectionCard>

              <SectionCard title="قوانین و ارسال" description="همراهی بعد از ارسال وارد صف بررسی می‌شود." icon={<CheckCircle2 className="h-5 w-5" />}>
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800">
                  <ShieldCheck className="ml-1 inline h-4 w-4" /> متن همراهی نباید وعده سود، سهم، بازده مالی یا تضمین سرمایه بدهد.
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-200 hover:bg-violet-50/40">
                  <input type="checkbox" checked={form.agreeTerms} onChange={(event) => patch({ agreeTerms: event.target.checked })} className="mt-1 h-4 w-4 accent-violet-700" />
                  <span className="text-sm font-bold leading-7 text-slate-600">
                    با <Link href="/terms" className="font-black text-violet-700 hover:underline">شرایط استفاده</Link> و <Link href="/privacy" className="font-black text-violet-700 hover:underline">حریم خصوصی</Link> موافقم و تأیید می‌کنم اطلاعات واردشده صحیح است.
                  </span>
                </label>
                {!isValid() ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600 ring-1 ring-rose-100">عنوان، هدف مالی، Pitch حداقل ۳۰ کاراکتری، شبا و پذیرش قوانین لازم است.</p> : null}
              </SectionCard>
            </div>
          ) : null}

          {error ? <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-600">{error}</div> : null}

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0 || loading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 transition hover:border-violet-200 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowRight className="h-4 w-4" /> قبلی
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" onClick={() => changeStep(step + 1)} disabled={!canCompleteStep(step) || loading || uploadingCover || uploadingGallery || uploadingVideo} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
                ادامه <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={!isValid() || loading || uploadingCover || uploadingGallery || uploadingVideo} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {loading ? "در حال ارسال…" : "ارسال برای بررسی"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
