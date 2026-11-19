"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import MoneyInput from "@/components/forms/MoneyInput";
import { RequiredFieldsTooltip } from "@/components/forms/RequiredFieldsTooltip";


import Link from "next/link";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { uploadManagedMedia } from "@/lib/media/client-upload";
import { PublisherIdentitySelector, PublisherReviewCard, type PublisherWorkspace } from "@/components/identity/PublisherIdentitySelector";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  ImagePlus,
  Loader2,
  Send,
  Target,
  Trash2,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { canStartNeedFinalSubmission } from "@/lib/needs/submission-policy";
import { validateNeedSubmission } from "@/lib/needs/submission-validation";
import {
  CONTENT_CATEGORIES,
  NEED_TAG_LIMIT,
  NEED_TAG_SUGGESTIONS,
  NEED_URGENCY_OPTIONS,
  normalizeNeedTags,
  type NeedUrgency,
} from "@/lib/content-taxonomy";

interface NeedSubmitFormProps {
  embedded?: boolean;
  onSuccess?: () => void;
}

type SelectOption = { value: string; label: string };

type StepDefinition = {
  title: string;
  description: string;
  icon: LucideIcon;
};

const STEPS: StepDefinition[] = [
  { title: "معرفی نیاز", description: "عنوان، دسته و برچسب‌ها", icon: ClipboardList },
  { title: "شرح مسئله", description: "مسئله، تجربه و مخاطب", icon: FileText },
  { title: "ارزیابی نیاز", description: "راه‌حل، فوریت و ارزش", icon: Target },
  { title: "کاور و ارسال", description: "کاور کارت و مرور نهایی", icon: ImagePlus },
];

const categoryOptions: SelectOption[] = CONTENT_CATEGORIES.map((item) => ({ value: item, label: item }));
const urgencyOptions: SelectOption[] = NEED_URGENCY_OPTIONS.map((item) => ({ value: item.value, label: item.label }));

function classNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function normalizeDigits(value: string) {
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const faIndex = persianDigits.indexOf(digit);
    if (faIndex >= 0) return String(faIndex);
    const arIndex = arabicDigits.indexOf(digit);
    return arIndex >= 0 ? String(arIndex) : digit;
  });
}

function numericText(value: string) {
  return normalizeDigits(value).replace(/\D/g, "");
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <span className="mb-2 block text-sm font-black text-slate-700">
      {children}
      {required ? <span className="mr-1 text-rose-500">*</span> : null}
    </span>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  dir = "rtl",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  dir?: "rtl" | "ltr";
}) {
  return (
    <div className="relative">
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        dir={dir}
        className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-bold text-slate-800 outline-none transition sm:text-sm placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
      />
      {maxLength ? (
        <span className="pointer-events-none absolute bottom-1.5 left-3 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-slate-400">
          {value.length}/{maxLength}
        </span>
      ) : null}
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
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-bold leading-7 text-slate-800 outline-none transition sm:text-sm placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
      />
      {maxLength ? (
        <span className="pointer-events-none absolute bottom-2 left-3 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-slate-400">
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
  options: SelectOption[];
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, [open]);

  return (
    <div ref={ref} className={classNames("relative", open ? "z-[120]" : "z-10")} dir="rtl">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className={classNames(
          "group flex h-12 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-right text-sm font-bold outline-none transition",
          open ? "border-violet-400 ring-4 ring-violet-100" : "border-slate-200 hover:border-violet-200 hover:bg-violet-50/30",
          selected ? "text-slate-800" : "text-slate-400",
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">{selected?.label || placeholder}</span>
        <span className={classNames("grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-400 transition group-hover:bg-white group-hover:text-violet-600", open && "rotate-180 bg-violet-50 text-violet-700")}>
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>

      {open ? (
        <div className="absolute right-0 top-[calc(100%+8px)] z-[1000] w-full overflow-hidden rounded-2xl border border-violet-100 bg-white p-1.5 text-right shadow-[0_28px_70px_rgba(76,29,149,0.20)] ring-1 ring-violet-50" role="listbox">
          <div className="max-h-64 overflow-y-auto overscroll-contain py-1">
            {options.map((option) => {
              const active = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={classNames(
                    "mt-1 flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-black transition first:mt-0",
                    active ? "bg-violet-600 text-white shadow-sm shadow-violet-100" : "text-slate-700 hover:bg-violet-50 hover:text-violet-700",
                  )}
                  role="option"
                  aria-selected={active}
                >
                  <span>{option.label}</span>
                  {active ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20"><Check className="h-3.5 w-3.5" /></span> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SectionCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="relative overflow-visible rounded-[1.7rem] border border-slate-200/80 bg-white p-4 shadow-[0_18px_60px_rgba(15,23,42,0.05)] transition-colors hover:border-violet-200 sm:p-6" dir="rtl">
      <div className={classNames("flex items-start justify-between gap-4", description ? "mb-5" : "mb-4")}>
        <div className="text-right">
          <h3 className="text-base font-black text-slate-950 sm:text-lg">{title}</h3>
          {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600 ring-1 ring-violet-100">
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {children}
    </section>
  );
}

function StepBar({ step, completed, onSelect }: { step: number; completed: boolean[]; onSelect: (step: number) => void }) {
  return (
    <nav aria-label="مراحل ثبت نیاز" dir="rtl">
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((item, index) => {
          const Icon = item.icon;
          const active = step === index;
          const done = completed[index];
          const accessible = index <= step || completed.slice(0, index).every(Boolean);
          return (
            <li key={item.title}>
              <button
                type="button"
                disabled={!accessible}
                onClick={() => onSelect(index)}
                className={classNames(
                  "flex w-full items-center gap-3 rounded-2xl border p-3 text-right transition",
                  active
                    ? "border-violet-300 bg-violet-50 text-violet-800 shadow-[0_12px_30px_rgba(124,58,237,0.10)]"
                    : done
                      ? "border-emerald-100 bg-emerald-50/60 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50/40",
                  !accessible && "cursor-not-allowed opacity-45",
                )}
              >
                <span className={classNames("grid h-10 w-10 shrink-0 place-items-center rounded-xl", active ? "bg-violet-600 text-white" : done ? "bg-emerald-500 text-white" : "bg-slate-50 text-slate-400")}>
                  {done && !active ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-black sm:text-sm">{item.title}</span>
                  <span className="mt-0.5 block truncate text-[10px] font-bold opacity-65">{item.description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function TagEditor({
  tags,
  input,
  setInput,
  addTag,
  removeTag,
}: {
  tags: string[];
  input: string;
  setInput: (value: string) => void;
  addTag: (tag?: string) => void;
  removeTag: (tag: string) => void;
}) {
  const suggestions = NEED_TAG_SUGGESTIONS.filter((tag) => !tags.includes(tag)).slice(0, 4);
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-3 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">
      <input
        value={input}
        onChange={(event) => setInput(event.target.value)}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData("text");
          if (!/[،,؛;\n\r]/.test(pasted)) return;
          event.preventDefault();
          addTag(pasted);
        }}
        onBlur={() => { if (input.trim()) addTag(); }}
        onKeyDown={(event) => {
          if (["Enter", ",", "،", ";", "؛"].includes(event.key)) {
            event.preventDefault();
            addTag();
          }
          if (event.key === "Backspace" && !input && tags.length > 0) removeTag(tags[tags.length - 1]);
        }}
        placeholder="برچسب را بنویسید و Enter بزنید"
        className="mb-3 w-full border-none bg-transparent text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
        dir="rtl"
      />
      <div className="flex min-h-8 flex-wrap gap-2">
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => removeTag(tag)}
            className="group inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 ring-1 ring-slate-200 transition hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200"
            title="برای حذف کلیک کنید"
          >
            {tag}
            <X className="h-3.5 w-3.5 opacity-45 transition group-hover:rotate-90 group-hover:opacity-100" />
          </button>
        ))}
        {suggestions.map((tag) => (
          <button
            key={tag}
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => addTag(tag)}
            className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-600 ring-1 ring-violet-100 transition hover:bg-violet-600 hover:text-white"
          >
            + {tag}
          </button>
        ))}
        {!tags.length && !suggestions.length ? <span className="text-xs font-bold text-slate-400">هنوز برچسبی اضافه نشده است.</span> : null}
      </div>
    </div>
  );
}

export default function NeedSubmitForm({ embedded = false, onSuccess }: NeedSubmitFormProps) {
  const [step, setStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<boolean[]>(STEPS.map(() => false));
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [problem, setProblem] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [audience, setAudience] = useState("");
  const [currentSolutionsText, setCurrentSolutionsText] = useState("");
  const [solution, setSolution] = useState("");
  const [expectedPrice, setExpectedPrice] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [urgency, setUrgency] = useState<NeedUrgency>("medium");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [finalReviewConfirmed, setFinalReviewConfirmed] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [submittedSlug, setSubmittedSlug] = useState("");
  const submissionKeyRef = useRef("");
  const submissionInFlightRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [ownerWorkspaceId, setOwnerWorkspaceId] = useState<string | null>(null);
  const [publisherIdentity, setPublisherIdentity] = useState<PublisherWorkspace | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const formTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => formTopRef.current?.scrollIntoView({ behavior: "auto", block: "start" }), 40);
    return () => window.clearTimeout(timeout);
  }, []);

  const addTag = (tag = tagInput) => {
    const incoming = normalizeNeedTags(tag);
    if (!incoming.length) return;
    setSelectedTags((items) => normalizeNeedTags([...items, ...incoming]));
    setTagInput("");
  };

  const removeTag = (tag: string) => setSelectedTags((items) => items.filter((item) => item !== tag));

  function isStepComplete(index: number) {
    if (index === 0) return Boolean(title.trim() && summary.trim() && category);
    if (index === 1) return Boolean(problem.trim() && description.trim());
    if (index === 2) return Boolean(urgency);
    return true;
  }

  function missingFieldsForStep(index: number = step): string[] {
    if (index === 0) {
      return [
        !title.trim() ? "عنوان نیاز" : "",
        !summary.trim() ? "توضیح زیر عنوان" : "",
        !category ? "دسته‌بندی نیاز" : "",
      ].filter(Boolean);
    }
    if (index === 1) {
      return [
        !problem.trim() ? "صورت مسئله" : "",
        !description.trim() ? "زمینه و تجربه مسئله" : "",
      ].filter(Boolean);
    }
    if (index === 2) return urgency ? [] : ["فوریت نیاز"];
    return Array.from(new Set([
      ...missingFieldsForStep(0),
      ...missingFieldsForStep(1),
      !finalReviewConfirmed ? "تأیید مرور نهایی" : "",
      !ownerWorkspaceId ? "انتخاب هویت منتشرکننده" : "",
    ].filter(Boolean)));
  }

  function scrollTop() {
    window.requestAnimationFrame(() => formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function changeStep(next: number) {
    const targetStep = Math.max(0, Math.min(next, STEPS.length - 1));
    if (targetStep !== step) setFinalReviewConfirmed(false);
    setStep(targetStep);
    setErrorMessage("");
    setSubmitStatus("idle");
    scrollTop();
  }

  function goNext() {
    if (step >= STEPS.length - 1 || isSubmitting || isUploading) return;
    if (!isStepComplete(step)) {
      setSubmitStatus("error");
      setErrorMessage(step === 0 ? "عنوان، خلاصه و دسته‌بندی نیاز را کامل کن." : "صورت مسئله و زمینه و تجربه آن را وارد کن.");
      return;
    }
    setCompletedSteps((items) => items.map((item, index) => (index === step ? true : item)));
    changeStep(step + 1);
  }

  function selectStep(target: number) {
    if (target < step) {
      changeStep(target);
      return;
    }
    if (target === step) return;
    if (target === step + 1 && isStepComplete(step)) {
      setCompletedSteps((items) => items.map((item, index) => (index === step ? true : item)));
      changeStep(target);
      return;
    }
    if (completedSteps.slice(0, target).every(Boolean)) changeStep(target);
  }

  const resetForm = () => {
    setStep(0);
    setCompletedSteps(STEPS.map(() => false));
    setTitle("");
    setSummary("");
    setProblem("");
    setDescription("");
    setCategory("");
    setAudience("");
    setCurrentSolutionsText("");
    setSolution("");
    setExpectedPrice("");
    setCoverImageUrl("");
    setSelectedTags([]);
    setTagInput("");
    setUrgency("medium");
    setSubmitStatus("idle");
    setSubmittedSlug("");
    setFinalReviewConfirmed(false);
    submissionKeyRef.current = "";
    submissionInFlightRef.current = false;
    setErrorMessage("");
  };

  async function uploadCover(file?: File | null) {
    if (!file) return;
    setIsUploading(true);
    setErrorMessage("");
    setSubmitStatus("idle");

    try {
      const data = new FormData();
      data.append("file", file);
      data.append("kind", "image");
      data.append("usage", "cover");
      data.append("title", title.trim() || "کاور نیاز");

      const response = await uploadManagedMedia(data);
      const payload = (await response.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!response.ok || !payload.url) throw new Error(payload.message || "آپلود کاور ناموفق بود.");
      setCoverImageUrl(payload.url);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "آپلود کاور ناموفق بود.");
      setSubmitStatus("error");
    } finally {
      setIsUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (!canStartNeedFinalSubmission({
      step,
      finalStep: STEPS.length - 1,
      submitIntent: submitter?.dataset.submitIntent,
      inFlight: submissionInFlightRef.current,
    })) return;
    if (!finalReviewConfirmed || isUploading) {
      setSubmitStatus("error");
      setErrorMessage("ابتدا مرحله کاور و مرور نهایی را بررسی و ارسال نیاز را تایید کن.");
      return;
    }
    if (!ownerWorkspaceId) {
      setErrorMessage("برای ثبت نیاز، هویت منتشرکننده را از بخش «انتشار به نام» انتخاب کن.");
      showDashboardToast({ type: "warning", title: "هویت منتشرکننده انتخاب نشده", description: "هویت انتشار را مشخص کن." });
      setSubmitStatus("error");
      return;
    }
    if (!title.trim() || !summary.trim() || !category || !problem.trim() || !description.trim()) {
      setErrorMessage("اطلاعات ضروری مراحل قبل کامل نیست.");
      showDashboardToast({ type: "warning", title: "اطلاعات نیاز کامل نیست", description: "فیلدهای ضروری مراحل قبل را تکمیل کن." });
      setSubmitStatus("error");
      return;
    }

    const currentSolutions = currentSolutionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ title: "راه‌حل فعلی", description: line }));
    const validationIssues = validateNeedSubmission({
      ownerWorkspaceId,
      title: title.trim(),
      summary: summary.trim(),
      problem: problem.trim(),
      description: description.trim(),
      category,
      audience: audience.trim(),
      currentSolutions,
      solution: solution.trim(),
      expectedPrice: Number(numericText(expectedPrice)) || undefined,
      urgency,
      tags: selectedTags,
      coverImageUrl,
    }, { requireBase: true });
    if (validationIssues.length) {
      setSubmitStatus("error");
      setErrorMessage(validationIssues[0].message);
      showDashboardToast({ type: "error", title: "اطلاعات نیاز معتبر نیست", description: validationIssues[0].message });
      return;
    }

    submissionInFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");

    if (!submissionKeyRef.current) {
      submissionKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    }

    try {
      const response = await fetch("/api/needs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": submissionKeyRef.current,
        },
        credentials: "include",
        body: JSON.stringify({
          ownerWorkspaceId,
          title: title.trim(),
          summary: summary.trim(),
          problem: problem.trim(),
          description: description.trim(),
          category,
          audience: audience.trim(),
          currentSolutions,
          solution: solution.trim(),
          expectedPrice: Number(numericText(expectedPrice)) || undefined,
          urgency,
          tags: selectedTags,
          coverImageUrl,
          allowPublic: true,
          showTimeline: true,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as { message?: string; slug?: string };
      if (!response.ok) throw new Error(payload.message || "ثبت نیاز ناموفق بود.");
      if (!payload.slug) throw new Error("شناسه نیاز ثبت‌شده از سرور دریافت نشد.");
      setSubmittedSlug(payload.slug);
      setSubmitStatus("success");
      showDashboardToast({ type: "success", title: "نیاز ثبت و برای بررسی ارسال شد" });
      onSuccess?.();
    } catch (error) {
      setSubmitStatus("error");
      const message = error instanceof Error ? error.message : "ثبت نیاز ناموفق بود.";
      setErrorMessage(message);
      showDashboardToast({ type: "error", title: "نیاز ثبت نشد", description: message });
    } finally {
      submissionInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  const outerClass = embedded ? "w-full pt-4 sm:pt-5" : "min-h-screen bg-slate-50 px-4 pb-10 pt-14 sm:pt-16";

  if (submitStatus === "success") {
    return (
      <div className={embedded ? "w-full pt-10 sm:pt-16" : "min-h-screen bg-slate-50 px-4 py-20 sm:py-24"} dir="rtl">
        <div className="mx-auto max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">نیاز با موفقیت ثبت شد</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">نیاز برای بررسی ارسال شد و نتیجه را می‌توانی از بخش «نیازهای من» پیگیری کنی.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link
              href={submittedSlug
                ? `/me?view=needs&need=${encodeURIComponent(submittedSlug)}${ownerWorkspaceId ? `&workspace=${encodeURIComponent(ownerWorkspaceId)}` : ""}`
                : "/me?view=needs"}
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-violet-600 text-sm font-black text-white no-underline transition hover:bg-violet-700"
            >
              مشاهده نیاز ثبت‌شده
            </Link>
            <button type="button" onClick={resetForm} className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50">
              ثبت نیاز جدید
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={outerClass}>
      <div ref={formTopRef} className="mx-auto mt-3 w-full max-w-6xl scroll-mt-24 sm:mt-4" dir="rtl">
        <div className="mb-8 rounded-[2rem] border border-slate-200 bg-white/90 px-4 py-6 text-center shadow-[0_24px_80px_rgba(15,23,42,0.06)] backdrop-blur sm:px-8 sm:py-8">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
            <ClipboardList className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">ثبت نیاز جدید</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-7 text-slate-500">نیاز را مرحله‌به‌مرحله ثبت کن تا برای کاربران و سازنده‌ها واضح و قابل ارزیابی باشد.</p>
          <div className="mx-auto mt-5 max-w-xl text-right">
            <PublisherIdentitySelector
              value={ownerWorkspaceId}
              onChange={setOwnerWorkspaceId}
              onIdentityChange={setPublisherIdentity}
              disabled={isSubmitting || isUploading}
            />
            <p className="mt-2 text-[11px] font-bold leading-5 text-slate-400">نام و تصویر شما در صفحه عمومی این مورد به دیگران نمایش داده می‌شود.</p>
          </div>
          <div className="mt-7">
            <StepBar step={step} completed={completedSteps} onSelect={selectStep} />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-[2rem] border border-slate-200 bg-white/80 p-3 shadow-[0_24px_80px_rgba(15,23,42,0.06)] sm:p-5">
          {step === 0 ? (
            <div className="space-y-5">
              <SectionCard title="اطلاعات پایه" description="اطلاعاتی که کارت نیاز را معرفی می‌کند." icon={ClipboardList}>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <FieldLabel required>عنوان نیاز</FieldLabel>
                    <TextInput value={title} onChange={setTitle} maxLength={110} placeholder="مثلاً ابزار ساده مدیریت سفارش‌های اینستاگرام" />
                  </div>
                  <div>
                    <FieldLabel required>دسته‌بندی</FieldLabel>
                    <SelectInput value={category} onChange={setCategory} options={categoryOptions} placeholder="انتخاب دسته‌بندی" />
                  </div>
                </div>
                <div className="mt-4">
                  <FieldLabel required>توضیح زیر عنوان</FieldLabel>
                  <TextArea value={summary} onChange={setSummary} rows={3} maxLength={140} placeholder="در یک یا دو جمله بگو این نیاز برای چه کسی و چه کاری است." />
                </div>
                <div className="mt-4">
                  <FieldLabel>برچسب‌ها</FieldLabel>
                  <TagEditor tags={selectedTags} input={tagInput} setInput={setTagInput} addTag={addTag} removeTag={removeTag} />
                  <p className="mt-2 text-[11px] font-bold text-slate-400">حداکثر {NEED_TAG_LIMIT.toLocaleString("fa-IR")} برچسب؛ برچسب تکراری اضافه نمی‌شود.</p>
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-5">
              <SectionCard title="مسئله و تجربه واقعی" description="مسئله را کوتاه و سپس با جزئیات توضیح بده." icon={FileText}>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <FieldLabel required>صورت مسئله</FieldLabel>
                    <TextArea value={problem} onChange={setProblem} rows={5} maxLength={500} placeholder="مشکل دقیق چیست و چه نتیجه نامطلوبی ایجاد می‌کند؟" />
                  </div>
                  <div>
                    <FieldLabel required>زمینه و تجربه مسئله</FieldLabel>
                    <TextArea value={description} onChange={setDescription} rows={5} maxLength={3000} placeholder="بگو این مسئله کجا و چند وقت یک‌بار رخ می‌دهد، چه کسانی درگیرش هستند و چه اثری روی کار یا زندگی آن‌ها می‌گذارد." />
                  </div>
                </div>
                <div className="mt-4">
                  <FieldLabel>مخاطب این نیاز</FieldLabel>
                  <TextInput value={audience} onChange={setAudience} maxLength={140} placeholder="مثلاً فروشگاه‌های کوچک آنلاین" />
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <SectionCard title="راه‌حل‌های فعلی و انتظار از راه‌حل" description="اول بگو کاربران امروز چطور با مسئله کنار می‌آیند؛ بعد اگر خواستی مشخص کن یک راه‌حل خوب از نظر تو چه نتیجه‌ای باید بسازد." icon={Users}>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <FieldLabel>راه‌حل‌های فعلی کاربران</FieldLabel>
                    <TextArea value={currentSolutionsText} onChange={setCurrentSolutionsText} rows={5} placeholder="هر راه‌حل فعلی را در یک خط بنویس؛ مثلاً اکسل یا فرایند دستی" />
                  </div>
                  <div>
                    <FieldLabel>انتظار از یک راه‌حل خوب</FieldLabel>
                    <TextArea value={solution} onChange={setSolution} rows={5} maxLength={700} placeholder="اختیاری؛ لازم نیست خود راه‌حل را طراحی کنی. بگو یک راه‌حل خوب باید چه کاری را بهتر، ساده‌تر یا قابل‌اعتمادتر کند." />
                    <p className="mt-2 text-[11px] font-bold leading-6 text-slate-400">این بخش درباره نتیجه و ویژگی‌های مورد انتظار است، نه طراحی محصول یا ایده نهایی.</p>
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="ارزش و فوریت" icon={WalletCards}>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div>
                    <FieldLabel>فوریت نیاز</FieldLabel>
                    <SelectInput value={urgency} onChange={(value) => setUrgency(value as NeedUrgency)} options={urgencyOptions} placeholder="انتخاب فوریت" />
                  </div>
                  <div>
                    <FieldLabel>مبلغ مورد انتظار</FieldLabel>
                    <MoneyInput value={expectedPrice} onValueChange={setExpectedPrice} placeholder="مثلاً 150,000 تومان" className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-bold text-slate-800 outline-none transition sm:text-sm placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
                  </div>
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-5">
              <PublisherReviewCard identity={publisherIdentity} contentLabel="نیاز" />
              <SectionCard title="کاور نیاز" description="کاور فقط روی کارت‌ها و فهرست نیازها نمایش داده می‌شود." icon={ImagePlus}>
                <FileDropPasteArea ariaLabel="کاور نیاز" disabled={isUploading} onFiles={(files) => { void uploadCover(files[0]); }} className="grid gap-5 rounded-3xl lg:grid-cols-[320px_minmax(0,1fr)] lg:items-center">
                  <div className="aspect-[16/10] overflow-hidden rounded-3xl border border-dashed border-violet-200 bg-violet-50/50">
                    {coverImageUrl ? (
                      <RuntimeImage src={coverImageUrl} alt="کاور نیاز" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center text-violet-300">
                        <div className="text-center">
                          <ImagePlus className="mx-auto h-9 w-9" />
                          <span className="mt-2 block text-xs font-black">هنوز کاوری انتخاب نشده</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => void uploadCover(event.target.files?.[0])} />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => fileRef.current?.click()}
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-5 text-sm font-black text-white transition hover:bg-violet-700 disabled:opacity-50"
                      >
                        {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                        {isUploading ? "در حال آپلود…" : coverImageUrl ? "تغییر کاور" : "انتخاب کاور"}
                      </button>
                      {coverImageUrl ? (
                        <button type="button" onClick={() => setCoverImageUrl("")} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-5 text-sm font-black text-rose-600 transition hover:bg-rose-50">
                          <Trash2 className="h-4 w-4" /> حذف کاور
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-3 text-xs font-bold leading-6 text-slate-400">فرمت پیشنهادی JPG، PNG یا WEBP با تصویر افقی و واضح است.</p>
                  </div>
                </FileDropPasteArea>
              </SectionCard>

              <SectionCard title="مرور نهایی" icon={CheckCircle2}>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: "عنوان و دسته", done: Boolean(title.trim() && category) },
                    { label: "خلاصه کارت", done: Boolean(summary.trim()) },
                    { label: "مسئله و توضیح", done: Boolean(problem.trim() && description.trim()) },
                    { label: "کاور کارت", done: Boolean(coverImageUrl), optional: true },
                  ].map((item) => (
                    <div key={item.label} className={classNames("flex items-center gap-2 rounded-2xl px-3 py-3 text-xs font-black", item.done ? "bg-emerald-50 text-emerald-700" : item.optional ? "bg-slate-50 text-slate-500" : "bg-rose-50 text-rose-600")}>
                      <span className={classNames("grid h-7 w-7 shrink-0 place-items-center rounded-full", item.done ? "bg-emerald-100" : "bg-white ring-1 ring-current/10")}>
                        {item.done ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                      </span>
                      {item.label}{item.optional && !item.done ? " (اختیاری)" : ""}
                    </div>
                  ))}
                </div>
              </SectionCard>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50/65 px-4 py-4 text-right text-sm font-bold leading-7 text-violet-900 transition hover:bg-violet-50">
                <input
                  type="checkbox"
                  checked={finalReviewConfirmed}
                  onChange={(event) => setFinalReviewConfirmed(event.target.checked)}
                  disabled={isSubmitting || isUploading}
                  className="mt-1.5 h-5 w-5 shrink-0 accent-violet-700"
                />
                <span>اطلاعات نیاز و بخش تصویر را بررسی کردم و می‌خواهم این نیاز برای بررسی ارسال شود.</span>
              </label>
            </div>
          ) : null}

          {submitStatus === "error" && errorMessage ? (
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black leading-7 text-rose-600">
              <AlertCircle className="mt-1 h-5 w-5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.45fr)]">
            <button
              type="button"
              onClick={() => changeStep(step - 1)}
              disabled={step === 0 || isSubmitting || isUploading}
              className="ravaj-back-link ravaj-back-link--wide h-12 w-full justify-center disabled:cursor-not-allowed disabled:opacity-40 sm:h-14 sm:w-auto sm:justify-self-start"
            >
              <ArrowRight className="h-4 w-4" /> بازگشت
            </button>
            {step < STEPS.length - 1 ? (
              <RequiredFieldsTooltip missingFields={missingFieldsForStep(step)} disabled={!isStepComplete(step) || isSubmitting || isUploading} className="w-full sm:w-auto">
              <button
                type="button"
                onClick={goNext}
                disabled={!isStepComplete(step) || isSubmitting || isUploading}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-6 text-sm font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45 sm:h-14 sm:w-auto"
              >
                ادامه <ArrowLeft className="h-5 w-5" />
              </button>
              </RequiredFieldsTooltip>
            ) : (
              <RequiredFieldsTooltip missingFields={missingFieldsForStep(step)} disabled={isSubmitting || isUploading || !finalReviewConfirmed || !title.trim() || !summary.trim() || !category || !problem.trim() || !description.trim() || !ownerWorkspaceId} className="w-full sm:w-auto">
              <button
                type="submit"
                data-submit-intent="final"
                disabled={isSubmitting || isUploading || !finalReviewConfirmed || !title.trim() || !summary.trim() || !category || !problem.trim() || !description.trim() || !ownerWorkspaceId}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-6 text-sm font-black text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45 sm:h-14 sm:w-auto"
              >
                {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
                {isSubmitting ? "در حال ثبت…" : "ارسال برای بررسی"}
              </button>
              </RequiredFieldsTooltip>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
