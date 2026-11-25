"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import MoneyInput from "@/components/forms/MoneyInput";
import { RequiredFieldsTooltip } from "@/components/forms/RequiredFieldsTooltip";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import { uploadManagedMedia } from "@/lib/media/client-upload";
import Link from "next/link";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { useEffect, useMemo, useRef, useState, type DragEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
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
  GripVertical,
  Heart,
  Image as ImageIcon,
  Images,
  Info,
  Pencil,
  Loader2,
  MoveDown,
  MoveUp,
  Plus,
  Rocket,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UsersRound,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { useDashboardResource } from "@/lib/dashboard/resource-context";
import { PublisherIdentitySelector, PublisherReviewCard, type PublisherWorkspace } from "@/components/identity/PublisherIdentitySelector";
import { CampaignCreatorVerificationGate } from "@/components/creator/CampaignCreatorVerificationGate";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { validateCampaignSubmission } from "@/lib/campaign-submission-validation";
import {
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_DURATION_OPTIONS,
  CAMPAIGN_FUNDING_OPTIONS,
  CAMPAIGN_STAGE_OPTIONS,
  CAMPAIGN_TYPE_OPTIONS,
  campaignStageLabel,
  normalizeDigits,
  type CampaignFundingModel,
  type CampaignStage,
  type CampaignType as CampaignTypeValue,
} from "@/lib/campaign-taxonomy";
import {
  CAMPAIGN_PAYMENT_MAX,
  CAMPAIGN_PAYMENT_MIN,
  campaignAllowedRewardKinds,
  campaignFundingPolicyText,
  campaignRewardDeliveryLabel,
  campaignStageTypeWarning,
  campaignTypeRequiresProduct,
  defaultFundingModelForCampaignType,
  validateCampaignFinancialTerms,
} from "@/lib/campaign-rules";

type FundingModel = CampaignFundingModel;
type CampaignType = CampaignTypeValue;

type CampaignSubmitFormProps = {
  embedded?: boolean;
  backHref?: string;
  successPrimaryHref?: string;
  successPrimaryLabel?: string;
  successSecondaryHref?: string;
  successSecondaryLabel?: string;
  needSlug?: string;
  editSlug?: string;
};

interface Reward {
  id: number | string;
  title: string;
  amount: string;
  description: string;
  limit: string;
  kind: "physical" | "digital" | "service" | "access" | "donation";
  deliveryEstimate: string;
  deliveryDaysAfterEnd: string;
  deliveryMethod: "shipping" | "pickup" | "digital";
  requiresShipping: boolean;
  perUserLimit: string;
  shippingCost: string;
  pickupInstructions: string;
}


interface CampaignAudienceItem {
  id: string;
  title: string;
  description: string;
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
  stage: CampaignStage;
  coverImageUrl: string;
  coverImageName: string;
  gallery: CampaignMediaItem[];
  videoUrl: string;
  videoName: string;
  productId: string;
  needSlug: string;
  campaignType: CampaignType;
  fundingModel: FundingModel;
  goalAmount: string;
  allowOpenSupport: boolean;
  openSupportMinAmount: string;
  durationDays: string;
  pitch: string;
  suitableFor: CampaignAudienceItem[];
  suitableForDescription: string;
  risks: string;
  refundPolicy: string;
  deliveryDate: string;
  rewards: Reward[];
  agreeTerms: boolean;
}

const INITIAL: CampaignForm = {
  title: "",
  slug: "",
  subtitle: "",
  category: "",
  stage: "prototype",
  coverImageUrl: "",
  coverImageName: "",
  gallery: [],
  videoUrl: "",
  videoName: "",
  productId: "",
  needSlug: "",
  campaignType: "pre-access",
  fundingModel: "keep-what-you-raise",
  goalAmount: "",
  allowOpenSupport: false,
  openSupportMinAmount: "",
  durationDays: "30",
  pitch: "",
  suitableFor: [],
  suitableForDescription: "",
  risks: "",
  refundPolicy: "",
  deliveryDate: "",
  rewards: [],
  agreeTerms: false,
};

const CAMPAIGN_TYPES: { key: CampaignType; label: string; description: string; icon: LucideIcon }[] = CAMPAIGN_TYPE_OPTIONS.map((item, index) => ({
  key: item.value,
  label: item.label,
  description: item.description,
  icon: [Rocket, CalendarCheck, Heart, Heart][index] ?? Rocket,
}));

const FUNDING_MODELS = CAMPAIGN_FUNDING_OPTIONS.map((item) => ({ key: item.value, label: item.label, description: item.description }));
const DURATION_OPTIONS = CAMPAIGN_DURATION_OPTIONS.map(String);

const STEPS = [
  { label: "معرفی همراهی", description: "عنوان، دسته، مرحله و کاور الزامی", icon: Rocket },
  { label: "مدل و هدف", description: "نوع همراهی، هدف و حمایت آزاد", icon: CalendarCheck },
  { label: "روایت و سطح‌ها", description: "روایت، سطح‌های همراهی و تسویه", icon: Gift },
  { label: "بررسی و ارسال", description: "مرور قرارداد مالی و قوانین", icon: CheckCircle2 },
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
  min,
  inputMode,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
  dir?: "rtl" | "ltr";
  min?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  disabled?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      min={min}
      inputMode={inputMode}
      disabled={disabled}
      className={cn(
        "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base font-bold text-slate-800 outline-none transition sm:text-sm placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:border-slate-200",
        dir === "ltr" ? "text-left" : "text-right",
      )}
      dir={dir}
    />
  );
}

function JalaliDateInput({ value, onChange, minDate, disabled = false }: { value: string; onChange: (value: string) => void; minDate?: string; disabled?: boolean }) {
  return (
    <DatePicker
      value={value ? new Date(`${value.slice(0, 10)}T12:00:00`) : ""}
      onChange={(next) => {
        const picked = Array.isArray(next) ? next[0] : next;
        if (!picked) return onChange("");
        const date = (picked as DateObject).toDate();
        const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
        onChange(local.toISOString().slice(0, 10));
      }}
      minDate={minDate ? new Date(`${minDate}T12:00:00`) : undefined}
      calendar={persian}
      locale={persian_fa}
      calendarPosition="bottom-right"
      format="YYYY/MM/DD"
      placeholder="انتخاب تاریخ شمسی"
      editable={false}
      disabled={disabled}
      portal
      inputClass="h-12 w-full cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 text-right text-base font-black sm:text-sm text-slate-900 outline-none transition hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100"
      containerClassName="w-full"
    />
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        disabled={disabled}
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-bold leading-7 text-slate-800 outline-none transition sm:text-sm placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:border-slate-200"
        dir="rtl"
      />
      {maxLength ? <span className="absolute bottom-3 left-4 text-[11px] font-bold text-slate-400">{value.length}/{maxLength}</span> : null}
    </div>
  );
}

function SelectInput({
  value,
  onChange,
  options,
  placeholder = "انتخاب کن",
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<string | { value: string; label: string; description?: string }>;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const normalized = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  const selected = normalized.find((option) => option.value === value);
  return (
    <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
      <button
        type="button"
        onClick={() => !disabled && setOpen((current) => !current)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-4 text-right text-sm font-bold outline-none transition",
          open ? "border-violet-400 ring-4 ring-violet-100" : "border-slate-200 hover:border-violet-200",
          selected ? "text-slate-800" : "text-slate-400",
          disabled && "cursor-not-allowed bg-slate-100 text-slate-500 hover:border-slate-200",
        )}
      >
        <span className="min-w-0">
          <span className="block truncate">{selected?.label ?? placeholder}</span>
          {selected?.description ? <span className="mt-0.5 block truncate text-[10px] font-bold text-slate-400">{selected.description}</span> : null}
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition", open && "rotate-180 text-violet-600")} />
      </button>
      {open ? (
        <div className="absolute z-40 mt-2 max-h-72 w-full overflow-auto rounded-2xl border border-violet-100 bg-white p-2 shadow-[0_22px_60px_rgba(76,29,149,0.18)]" role="listbox">
          {normalized.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => { onChange(option.value); setOpen(false); }}
                className={cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition", active ? "bg-violet-600 text-white" : "text-slate-700 hover:bg-violet-50")}
              >
                <span className="min-w-0">
                  <span className="block text-xs font-black">{option.label}</span>
                  {option.description ? <span className={cn("mt-0.5 block text-[10px] font-bold", active ? "text-violet-100" : "text-slate-400")}>{option.description}</span> : null}
                </span>
                {active ? <Check className="h-4 w-4 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function AmountInput({ value, onChange, placeholder, disabled = false }: { value: string; onChange: (value: string) => void; placeholder?: string; disabled?: boolean }) {
  return (
    <div className="relative">
      <MoneyInput
        value={value}
        onValueChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        className="h-12 w-full rounded-2xl border border-slate-200 bg-white py-3 pl-20 pr-4 text-right text-base font-bold sm:text-sm text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:border-slate-200"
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

function AudienceManager({
  items,
  description,
  onItemsChange,
  onDescriptionChange,
}: {
  items: CampaignAudienceItem[];
  description: string;
  onItemsChange: (items: CampaignAudienceItem[]) => void;
  onDescriptionChange: (description: string) => void;
}) {
  function addItem() {
    if (items.length >= 8) return;
    onItemsChange([
      ...items,
      { id: `audience-${crypto.randomUUID()}`, title: "", description: "" },
    ]);
  }

  function updateItem(id: string, fields: Partial<Pick<CampaignAudienceItem, "title" | "description">>) {
    onItemsChange(items.map((item) => item.id === id ? { ...item, ...fields } : item));
  }

  function removeItem(id: string) {
    onItemsChange(items.filter((item) => item.id !== id));
  }

  return (
    <div className="overflow-hidden rounded-[1.6rem] border border-violet-100 bg-gradient-to-b from-violet-50/70 to-white">
      <div className="flex flex-col gap-4 border-b border-violet-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3 text-right">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm ring-1 ring-violet-100">
            <UsersRound className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-black text-slate-950 sm:text-base">مناسب چه کسانی است؟</p>
              <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black text-violet-600 ring-1 ring-violet-100">اختیاری</span>
            </div>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">مخاطب‌ها را دانه‌دانه اضافه کن؛ برای هر مورد می‌توانی توضیح هم بنویسی.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={addItem}
          disabled={items.length >= 8}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Plus className="h-4 w-4" /> افزودن مخاطب
        </button>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {items.length ? (
          <div className="grid gap-3">
            {items.map((item, index) => (
              <div key={item.id} className="rounded-3xl border border-slate-200 bg-white p-3.5 shadow-[0_10px_30px_rgba(15,23,42,0.04)] sm:p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-violet-50 text-xs font-black text-violet-700 ring-1 ring-violet-100">{(index + 1).toLocaleString("fa-IR")}</span>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <FieldLabel>عنوان مخاطب</FieldLabel>
                      <TextInput
                        value={item.title}
                        onChange={(title) => updateItem(item.id, { title })}
                        placeholder="مثلاً فریلنسرهایی که می‌خواهند سریع‌تر پروژه تحویل دهند"
                        maxLength={100}
                      />
                    </div>
                    <div>
                      <FieldLabel>توضیح این مورد</FieldLabel>
                      <TextArea
                        value={item.description}
                        onChange={(itemDescription) => updateItem(item.id, { description: itemDescription })}
                        placeholder="اختیاری؛ توضیح بده چرا این همراهی برای این گروه مناسب است."
                        rows={3}
                        maxLength={320}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`حذف مخاطب ${(index + 1).toLocaleString("fa-IR")}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-rose-100 bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={addItem}
            className="flex w-full items-center justify-center gap-2 rounded-3xl border border-dashed border-violet-200 bg-violet-50/45 px-4 py-5 text-xs font-black text-violet-700 transition hover:border-violet-300 hover:bg-violet-50"
          >
            <Plus className="h-4 w-4" /> اولین مخاطب را اضافه کن
          </button>
        )}

        <div className="relative py-1">
          <div className="absolute inset-x-0 top-1/2 h-px bg-slate-100" />
          <span className="relative mx-auto block w-max bg-white px-3 text-[10px] font-black text-slate-400">یا فقط توضیح کلی بنویس</span>
        </div>

        <div>
          <FieldLabel>توضیح کلی مخاطبان</FieldLabel>
          <TextArea
            value={description}
            onChange={onDescriptionChange}
            placeholder="مثلاً این همراهی برای تیم‌ها و افرادی مناسب است که می‌خواهند بدون ساخت زیرساخت از صفر، سریع‌تر ایده‌شان را آزمایش کنند."
            rows={4}
            maxLength={900}
          />
          <FieldHint>این متن مستقل از موارد بالاست؛ می‌توانی فقط همین توضیح را وارد کنی یا آن را کنار فهرست مخاطب‌ها نمایش بدهی.</FieldHint>
        </div>
      </div>
    </div>
  );
}

function RewardsManager({ rewards, setRewards, campaignType, disabled = false }: { rewards: Reward[]; setRewards: (rewards: Reward[]) => void; campaignType: CampaignType; disabled?: boolean }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<Reward["id"] | null>(null);
  const allowedKinds = campaignAllowedRewardKinds(campaignType);
  const initialKind = (allowedKinds.find((kind) => kind !== "donation") ?? allowedKinds[0] ?? "digital") as Reward["kind"];
  const emptyDraft = (kind: Reward["kind"] = initialKind): Omit<Reward, "id"> => ({
    title: "",
    amount: "",
    description: "",
    limit: "",
    kind,
    deliveryEstimate: "",
    deliveryDaysAfterEnd: "14",
    deliveryMethod: kind === "physical" ? "shipping" : "digital",
    requiresShipping: kind === "physical",
    perUserLimit: "",
    shippingCost: "",
    pickupInstructions: "",
  });
  const [draft, setDraft] = useState<Omit<Reward, "id">>(() => emptyDraft());
  const [draftError, setDraftError] = useState("");
  const [draggedRewardId, setDraggedRewardId] = useState<Reward["id"] | null>(null);
  const [dragTargetRewardId, setDragTargetRewardId] = useState<Reward["id"] | null>(null);

  const rewardKey = (id: Reward["id"]) => String(id);

  function reorderReward(sourceId: Reward["id"], targetId: Reward["id"]) {
    const sourceIndex = rewards.findIndex((reward) => rewardKey(reward.id) === rewardKey(sourceId));
    const targetIndex = rewards.findIndex((reward) => rewardKey(reward.id) === rewardKey(targetId));
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const next = [...rewards];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    setRewards(next);
  }

  function moveReward(rewardId: Reward["id"], direction: -1 | 1) {
    const sourceIndex = rewards.findIndex((reward) => rewardKey(reward.id) === rewardKey(rewardId));
    const targetIndex = sourceIndex + direction;
    if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= rewards.length) return;
    const next = [...rewards];
    [next[sourceIndex], next[targetIndex]] = [next[targetIndex], next[sourceIndex]];
    setRewards(next);
  }

  function startRewardDrag(event: DragEvent<HTMLButtonElement>, rewardId: Reward["id"]) {
    if (disabled) return;
    setDraggedRewardId(rewardId);
    setDragTargetRewardId(rewardId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", rewardKey(rewardId));
  }

  function dropReward(event: DragEvent<HTMLDivElement>, targetId: Reward["id"]) {
    event.preventDefault();
    if (disabled) return;
    const sourceId = draggedRewardId ?? event.dataTransfer.getData("text/plain");
    if (sourceId !== null && sourceId !== "") reorderReward(sourceId, targetId);
    setDraggedRewardId(null);
    setDragTargetRewardId(null);
  }

  function resetDraft() {
    const kind = (allowedKinds.find((item) => item !== "donation") ?? allowedKinds[0] ?? "digital") as Reward["kind"];
    setDraft(emptyDraft(kind));
    setEditingId(null);
    setDraftError("");
  }

  function startEdit(reward: Reward) {
    setDraft({
      title: reward.title,
      amount: reward.amount,
      description: reward.description,
      limit: reward.limit,
      kind: reward.kind,
      deliveryEstimate: reward.deliveryEstimate,
      deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
      deliveryMethod: reward.deliveryMethod,
      requiresShipping: reward.requiresShipping,
      perUserLimit: reward.perUserLimit,
      shippingCost: reward.shippingCost,
      pickupInstructions: reward.pickupInstructions,
    });
    setEditingId(reward.id);
    setDraftError("");
    setAdding(true);
  }

  function saveReward() {
    const amount = Number(normalizeDigits(draft.amount).replace(/\D/g, ""));
    const limit = Number(normalizeDigits(draft.limit).replace(/\D/g, "")) || 0;
    const perUserLimit = Number(normalizeDigits(draft.perUserLimit).replace(/\D/g, "")) || 0;
    const shippingCost = draft.kind === "physical" && draft.deliveryMethod === "shipping"
      ? Number(normalizeDigits(draft.shippingCost).replace(/\D/g, "")) || 0
      : 0;
    if (!draft.title.trim()) return setDraftError("عنوان سطح همراهی را وارد کن.");
    if (amount < CAMPAIGN_PAYMENT_MIN || amount > CAMPAIGN_PAYMENT_MAX) return setDraftError("مبلغ سطح باید بین ۱۰ هزار تا یک میلیارد تومان باشد.");
    if (amount + shippingCost > CAMPAIGN_PAYMENT_MAX) return setDraftError("مجموع مبلغ سطح و هزینه ارسال نمی‌تواند بیشتر از یک میلیارد تومان باشد.");
    if (rewards.some((reward) => reward.id !== editingId && Number(reward.amount) === amount)) return setDraftError("یک سطح دیگر با همین مبلغ وجود دارد.");
    if (!allowedKinds.includes(draft.kind)) return setDraftError("نوع مزیت با نوع همراهی انتخاب‌شده سازگار نیست.");
    const deliveryDaysAfterEnd = Number(normalizeDigits(draft.deliveryDaysAfterEnd).replace(/\D/g, "")) || 0;
    if (draft.kind !== "donation" && (deliveryDaysAfterEnd < 1 || deliveryDaysAfterEnd > 3650)) return setDraftError("زمان تحویل باید بین ۱ تا ۳۶۵۰ روز پس از پایان همراهی باشد.");
    if (limit > 0 && perUserLimit > limit) return setDraftError("محدودیت هر کاربر نمی‌تواند از ظرفیت کل بیشتر باشد.");
    if (draft.kind === "physical" && draft.deliveryMethod === "pickup" && draft.pickupInstructions.trim().length < 5) return setDraftError("محل و توضیحات تحویل حضوری را کامل وارد کن.");
    const deliveryMethod = draft.kind === "physical" ? draft.deliveryMethod : "digital";
    const rewardId = editingId ?? globalThis.crypto.randomUUID();
    const normalized: Reward = {
      ...draft,
      title: draft.title.trim(),
      amount: String(amount),
      description: draft.description.trim(),
      limit: limit > 0 ? String(limit) : "",
      perUserLimit: perUserLimit > 0 ? String(perUserLimit) : "",
      shippingCost: shippingCost > 0 ? String(shippingCost) : "",
      pickupInstructions: deliveryMethod === "pickup" ? draft.pickupInstructions.trim() : "",
      deliveryDaysAfterEnd: deliveryDaysAfterEnd > 0 ? String(deliveryDaysAfterEnd) : "",
      deliveryEstimate: campaignRewardDeliveryLabel(deliveryDaysAfterEnd),
      deliveryMethod,
      requiresShipping: draft.kind === "physical" && deliveryMethod === "shipping",
      id: rewardId,
    };
    const next = editingId == null
      ? [...rewards, normalized]
      : rewards.map((reward) => reward.id === editingId ? normalized : reward);
    setRewards(next);
    resetDraft();
    setAdding(false);
  }

  const kindOptions = [
    { value: "physical", label: "کالای فیزیکی" },
    { value: "digital", label: "فایل یا محصول دیجیتال" },
    { value: "service", label: "خدمت" },
    { value: "access", label: "دسترسی/عضویت" },
  ].filter((option) => allowedKinds.includes(option.value as Reward["kind"]));

  return (
    <div className="space-y-3">
      {rewards.length ? (
        <div className="space-y-2">
          <p className="px-1 text-[11px] font-bold leading-5 text-slate-500">ترتیب این فهرست، ترتیب نمایش هدیه‌ها در صفحه همراهی است. برای جابه‌جایی، دستگیره هر ردیف را بکش.</p>
          {rewards.map((reward, index) => {
            const isDragged = draggedRewardId !== null && rewardKey(draggedRewardId) === rewardKey(reward.id);
            const isDragTarget = dragTargetRewardId !== null && rewardKey(dragTargetRewardId) === rewardKey(reward.id) && !isDragged;
            return (
              <div
                key={reward.id}
                onDragOver={(event) => {
                  if (disabled) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragTargetRewardId(reward.id);
                }}
                onDrop={(event) => dropReward(event, reward.id)}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border bg-slate-50 p-3 transition sm:p-4",
                  isDragged ? "border-violet-300 opacity-55" : isDragTarget ? "border-violet-500 ring-2 ring-violet-100" : "border-slate-200",
                )}
              >
                <button
                  type="button"
                  draggable={!disabled}
                  disabled={disabled}
                  onDragStart={(event) => startRewardDrag(event, reward.id)}
                  onDragEnd={() => { setDraggedRewardId(null); setDragTargetRewardId(null); }}
                  className="mt-0.5 grid h-9 w-9 shrink-0 cursor-grab place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-200 transition hover:text-violet-700 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`جابه‌جایی سطح ${reward.title}`}
                  title="برای تغییر ترتیب بکش"
                >
                  <GripVertical className="h-4 w-4" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700">نمایش {Number(index + 1).toLocaleString("fa-IR")}</span>
                    <p className="text-sm font-black text-slate-900">{reward.title}</p>
                  </div>
                  <p className="mt-1 text-xs font-bold text-slate-500">{Number(reward.amount).toLocaleString("fa-IR")} تومان{reward.limit ? ` — ظرفیت ${Number(reward.limit).toLocaleString("fa-IR")} سفارش` : " — ظرفیت نامحدود"}{reward.perUserLimit ? ` — حداکثر ${Number(reward.perUserLimit).toLocaleString("fa-IR")} سفارش برای هر کاربر` : ""}</p>
                  <p className="mt-1 text-[11px] font-black text-violet-600">{reward.kind === "physical" ? "فیزیکی" : reward.kind === "digital" ? "دیجیتال" : reward.kind === "service" ? "خدمت" : "دسترسی"}{reward.kind === "physical" ? (reward.requiresShipping ? ` — ارسال پستی${reward.shippingCost ? ` (${Number(reward.shippingCost).toLocaleString("fa-IR")} تومان)` : " رایگان"}` : " — تحویل حضوری") : " — بدون آدرس پستی"}</p>
                  {reward.deliveryDaysAfterEnd ? <p className="mt-1 text-xs font-bold text-slate-500">تحویل: {campaignRewardDeliveryLabel(Number(reward.deliveryDaysAfterEnd))}</p> : null}
                  {reward.pickupInstructions ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">محل تحویل: {reward.pickupInstructions}</p> : null}
                  {reward.description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{reward.description}</p> : null}
                </div>

                <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                  <button type="button" disabled={disabled || index === 0} onClick={() => moveReward(reward.id, -1)} className="grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-100 transition hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-30" aria-label="انتقال یک ردیف به بالا"><MoveUp className="h-4 w-4" /></button>
                  <button type="button" disabled={disabled || index === rewards.length - 1} onClick={() => moveReward(reward.id, 1)} className="grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-100 transition hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-30" aria-label="انتقال یک ردیف به پایین"><MoveDown className="h-4 w-4" /></button>
                  <button type="button" disabled={disabled} onClick={() => startEdit(reward)} className="grid h-11 w-11 place-items-center rounded-xl bg-white text-violet-600 ring-1 ring-violet-100 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40" aria-label="ویرایش سطح"><Pencil className="h-4 w-4" /></button>
                  <button type="button" disabled={disabled} onClick={() => setRewards(rewards.filter((item) => item.id !== reward.id))} className="grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-100 transition hover:bg-rose-50 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40" aria-label="حذف سطح"><X className="h-4 w-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      ) : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs font-bold leading-6 text-slate-500">هنوز سطحی تعریف نشده است. اگر فقط حمایت آزاد می‌پذیری، لازم نیست سطح هدیه بسازی.</div>}

      {adding ? (
        <div className="rounded-3xl border border-violet-200 bg-violet-50/70 p-4 ring-1 ring-violet-100">
          <p className="mb-3 text-sm font-black text-violet-900">{editingId == null ? "سطح جدید" : "ویرایش سطح همراهی"}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><FieldLabel required>عنوان سطح</FieldLabel><TextInput value={draft.title} onChange={(title) => setDraft((current) => ({ ...current, title }))} placeholder="مثلاً دسترسی زودهنگام" /></div>
            <div><FieldLabel required>مبلغ این سطح</FieldLabel><AmountInput value={draft.amount} onChange={(amount) => setDraft((current) => ({ ...current, amount }))} placeholder="۵۰۰۰۰" /></div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><FieldLabel>توضیح مزیت</FieldLabel><TextInput value={draft.description} onChange={(description) => setDraft((current) => ({ ...current, description }))} placeholder="حامی دقیقاً چه چیزی دریافت می‌کند؟" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><FieldLabel>ظرفیت کل</FieldLabel><TextInput value={draft.limit} onChange={(limit) => setDraft((current) => ({ ...current, limit: normalizeDigits(limit).replace(/\D/g, "") }))} placeholder="خالی = نامحدود" dir="ltr" /></div>
              <div><FieldLabel>محدودیت هر کاربر</FieldLabel><TextInput value={draft.perUserLimit} onChange={(perUserLimit) => setDraft((current) => ({ ...current, perUserLimit: normalizeDigits(perUserLimit).replace(/\D/g, "") }))} placeholder="خالی = بدون محدودیت" dir="ltr" /></div>
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><FieldLabel required>نوع مزیت</FieldLabel><SelectInput value={draft.kind} onChange={(kind) => setDraft((current) => ({ ...current, kind: kind as Reward["kind"], deliveryMethod: kind === "physical" ? "shipping" : "digital", requiresShipping: kind === "physical", shippingCost: "", pickupInstructions: "" }))} options={kindOptions} /></div>
            {draft.kind === "physical" ? <div><FieldLabel required>روش تحویل</FieldLabel><SelectInput value={draft.deliveryMethod} onChange={(deliveryMethod) => setDraft((current) => ({ ...current, deliveryMethod: deliveryMethod as Reward["deliveryMethod"], requiresShipping: deliveryMethod === "shipping", shippingCost: deliveryMethod === "shipping" ? current.shippingCost : "", pickupInstructions: deliveryMethod === "pickup" ? current.pickupInstructions : "" }))} options={[{ value: "shipping", label: "ارسال پستی — دریافت آدرس در پرداخت" }, { value: "pickup", label: "تحویل حضوری — بدون آدرس پستی" }]} /></div> : null}
          </div>
          {draft.kind !== "physical" ? (
            <div className="mt-3"><FieldLabel required>زمان تحویل پس از پایان همراهی</FieldLabel><TextInput value={draft.deliveryDaysAfterEnd} onChange={(deliveryDaysAfterEnd) => setDraft((current) => ({ ...current, deliveryDaysAfterEnd: normalizeDigits(deliveryDaysAfterEnd).replace(/\D/g, "").slice(0, 4) }))} placeholder="مثلاً ۱۴" inputMode="numeric" maxLength={4} /><p className="mt-1 text-[11px] font-bold text-slate-400">تعداد روز؛ زمان دقیق از تاریخ پایان واقعی همراهی محاسبه می‌شود.</p></div>
          ) : null}
          {draft.kind === "physical" ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><FieldLabel required>زمان تحویل پس از پایان همراهی</FieldLabel><TextInput value={draft.deliveryDaysAfterEnd} onChange={(deliveryDaysAfterEnd) => setDraft((current) => ({ ...current, deliveryDaysAfterEnd: normalizeDigits(deliveryDaysAfterEnd).replace(/\D/g, "").slice(0, 4) }))} placeholder="مثلاً ۱۴" inputMode="numeric" maxLength={4} /><p className="mt-1 text-[11px] font-bold text-slate-400">تعداد روز؛ زمان دقیق از تاریخ پایان واقعی همراهی محاسبه می‌شود.</p></div>
              {draft.deliveryMethod === "shipping" ? <div><FieldLabel>هزینه ارسال</FieldLabel><AmountInput value={draft.shippingCost} onChange={(shippingCost) => setDraft((current) => ({ ...current, shippingCost }))} placeholder="خالی یا صفر = ارسال رایگان" /></div> : <div><FieldLabel required>محل و شرایط تحویل حضوری</FieldLabel><TextInput value={draft.pickupInstructions} onChange={(pickupInstructions) => setDraft((current) => ({ ...current, pickupInstructions }))} placeholder="مثلاً تهران، میدان ونک، هماهنگی تلفنی" maxLength={500} /></div>}
            </div>
          ) : null}
          {draftError ? <p className="mt-3 rounded-2xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 ring-1 ring-rose-100">{draftError}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={saveReward} className="inline-flex h-11 items-center justify-center rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">{editingId == null ? "ذخیره سطح" : "ثبت ویرایش"}</button>
            <button type="button" onClick={() => { resetDraft(); setAdding(false); }} className="inline-flex h-11 items-center justify-center rounded-2xl bg-white px-4 text-xs font-black text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50">انصراف</button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={disabled || campaignType === "donation"} onClick={() => { resetDraft(); setAdding(true); }} className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-200 bg-violet-50/60 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"><Gift className="h-4 w-4" /> {campaignType === "donation" ? "حمایت بدون هدیه سطح جداگانه ندارد" : "افزودن سطح همراهی"}</button>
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
        {form.coverImageUrl ? <RuntimeImage src={form.coverImageUrl} alt="پیش‌نمایش همراهی" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-violet-200"><Rocket className="h-9 w-9" /></div>}
        <span className="absolute right-2.5 top-2.5 rounded-full bg-slate-950/55 px-2.5 py-1 text-[9px] font-black text-white backdrop-blur">{campaignStageLabel(form.stage)}</span>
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
  editSlug: editSlugProp,
}: CampaignSubmitFormProps) {
  const searchParams = useSearchParams();
  const editSlug = (editSlugProp ?? searchParams.get("edit") ?? "").trim();
  const isEditing = Boolean(editSlug);
  const [form, setForm] = useState<CampaignForm>(INITIAL);
  const [initialLoading, setInitialLoading] = useState(isEditing);
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submittedSlug, setSubmittedSlug] = useState("");
  const [submittedForReview, setSubmittedForReview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [error, setError] = useState("");
  const [ownerWorkspaceId, setOwnerWorkspaceId] = useState<string | null>(null);
  const [publisherIdentity, setPublisherIdentity] = useState<PublisherWorkspace | null>(null);
  const [financialTermsLocked, setFinancialTermsLocked] = useState(false);
  type RelatedItem = { slug?: string; title?: string; status?: string; allowPublic?: boolean };
  const workspaceId = ownerWorkspaceId ?? undefined;
  const identities = useDashboardResource<{ activeWorkspaceId?: string }>("/api/me/workspaces", 30_000, undefined, step >= 1);
  const resourceWorkspaceId = identities.data?.activeWorkspaceId === workspaceId ? undefined : workspaceId;
  const relatedProducts = useDashboardResource<{ workspaceId?: string; products?: RelatedItem[] }>("/api/me/products", 30_000, resourceWorkspaceId, Boolean(workspaceId && step >= 1 && identities.data));
  const relatedNeeds = useDashboardResource<{ workspaceId?: string; needs?: RelatedItem[] }>("/api/me/needs", 30_000, resourceWorkspaceId, Boolean(workspaceId && step >= 1 && identities.data));
  const platform = useDashboardResource<{ campaignFeePercent?: number }>("/api/campaign-platform", 60_000, undefined, step >= 2);
  const availableProducts = ((relatedProducts.data?.workspaceId === workspaceId ? relatedProducts.data?.products : undefined) ?? [])
    .filter((item) => item.slug && item.title && !["removed", "rejected"].includes(item.status ?? ""));
  const availableNeeds = ((relatedNeeds.data?.workspaceId === workspaceId ? relatedNeeds.data?.needs : undefined) ?? [])
    .filter((item) => item.slug && item.title && (item.status === "approved" || item.status === "published") && item.allowPublic !== false);
  const platformFeePercent = Number(platform.data?.campaignFeePercent);
  const settlementNeeded = Boolean(workspaceId && step >= 2 && form.goalAmount);
  const [settlementAttempt, setSettlementAttempt] = useState(0);
  const [settlement, setSettlement] = useState<{ workspaceId: string; attempt: number; label: string; error?: boolean }>();
  const settlementAccount = settlementNeeded && settlement?.workspaceId === workspaceId && settlement?.attempt === settlementAttempt ? settlement : undefined;
  const sourceNeedSlug = (needSlugProp ?? "").trim();

  useEffect(() => {
    if (!settlementNeeded || !workspaceId) return;
    const controller = new AbortController();
    fetch(`/api/me/settlement-account?workspaceId=${encodeURIComponent(workspaceId)}`, {
      credentials: "include", cache: "no-store", signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("SETTLEMENT_UNAVAILABLE");
        const data = await response.json();
        if (data.workspaceId !== workspaceId) throw new Error("SETTLEMENT_SCOPE");
        const status = data.status === "verified" ? "تأیید شده"
          : data.status === "pending" ? "در حال بررسی"
          : data.status === "rejected" ? "نیازمند اصلاح" : "ثبت نشده";
        const masked = typeof data.maskedIban === "string" && data.maskedIban ? ` — ${data.maskedIban}` : "";
        if (!controller.signal.aborted) setSettlement({ workspaceId, attempt: settlementAttempt, label: status + masked });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSettlement({ workspaceId, attempt: settlementAttempt, label: "دریافت نشد", error: true });
      });
    return () => controller.abort();
  }, [settlementAttempt, settlementNeeded, workspaceId]);

  useEffect(() => {
    if (!sourceNeedSlug || isEditing) return;
    return scheduleEffectTask(() => {
      setForm((current) => current.needSlug ? current : { ...current, needSlug: sourceNeedSlug });
    });
  }, [isEditing, sourceNeedSlug]);

  useEffect(() => {
    if (!editSlug) return scheduleEffectTask(() => setInitialLoading(false));
    let active = true;
    const cancelInitialState = scheduleEffectTask(() => setInitialLoading(true));
    fetch(`/api/campaigns/${encodeURIComponent(editSlug)}`, { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.message || "دریافت اطلاعات همراهی ناموفق بود.");
        return data?.campaign;
      })
      .then((campaign) => {
        if (!active || !campaign) return;
        const loadedDeliveryDate = campaign.deliveryDate ? String(campaign.deliveryDate).slice(0, 10) : "";
        setFinancialTermsLocked(Boolean(campaign.financialTermsLocked));
        setForm({
          title: campaign.title ?? "",
          slug: campaign.slug ?? editSlug,
          subtitle: campaign.subtitle ?? "",
          category: campaign.category ?? "",
          stage: campaign.stage ?? "prototype",
          coverImageUrl: campaign.image ?? "",
          coverImageName: "",
          gallery: Array.isArray(campaign.gallery) ? campaign.gallery : [],
          videoUrl: campaign.videoUrl ?? "",
          videoName: campaign.videoUrl ? "ویدیو فعلی" : "",
          productId: campaign.product?.slug ?? "",
          needSlug: campaign.need?.slug ?? sourceNeedSlug,
          campaignType: campaign.campaignType ?? "pre-access",
          fundingModel: campaign.fundingModel ?? "all-or-nothing",
          goalAmount: String(campaign.targetAmount || ""),
          allowOpenSupport: Boolean(campaign.allowOpenSupport),
          openSupportMinAmount: String(campaign.openSupportMinAmount || campaign.minPledge || ""),
          durationDays: String(campaign.durationDays || 30),
          pitch: campaign.description ?? "",
          suitableFor: Array.isArray(campaign.suitableFor) ? campaign.suitableFor.map((item: Record<string, unknown>, index: number) => ({
            id: String(item.id ?? `audience-${index + 1}`),
            title: String(item.title ?? ""),
            description: String(item.description ?? ""),
          })) : [],
          suitableForDescription: campaign.suitableForDescription ?? "",
          risks: campaign.risks ?? "",
          refundPolicy: campaign.refundPolicy ?? "",
          deliveryDate: loadedDeliveryDate,
          rewards: Array.isArray(campaign.rewards) ? campaign.rewards.map((reward: Record<string, unknown>, index: number) => ({
            id: String(reward.id ?? `loaded-reward-${index}`),
            title: String(reward.title ?? ""),
            amount: String(reward.amount ?? reward.minAmount ?? ""),
            description: String(reward.description ?? ""),
            limit: reward.limit ? String(reward.limit) : "",
            kind: (["physical", "digital", "service", "access", "donation"].includes(String(reward.kind)) ? String(reward.kind) : "physical") as Reward["kind"],
            deliveryEstimate: String(reward.deliveryEstimate ?? reward.delivery ?? ""),
            deliveryDaysAfterEnd: String(reward.deliveryDaysAfterEnd ?? 14),
            deliveryMethod: String(reward.kind ?? "physical") === "physical" && reward.requiresShipping === false ? "pickup" : String(reward.kind ?? "physical") === "physical" ? "shipping" : "digital",
            requiresShipping: reward.requiresShipping === undefined ? String(reward.kind ?? "physical") === "physical" : Boolean(reward.requiresShipping),
            perUserLimit: reward.perUserLimit ? String(reward.perUserLimit) : "",
            shippingCost: reward.shippingCost ? String(reward.shippingCost) : "",
            pickupInstructions: String(reward.pickupInstructions ?? ""),
          })) : [],
          agreeTerms: true,
        });
      })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "دریافت اطلاعات همراهی ناموفق بود."); })
      .finally(() => { if (active) setInitialLoading(false); });
    return () => {
      active = false;
      cancelInitialState();
    };
  }, [editSlug, sourceNeedSlug]);
  const resolvedNeedSlug = form.needSlug.trim() || sourceNeedSlug;
  const sourceNeedHref = resolvedNeedSlug ? `/needs/${encodeURIComponent(resolvedNeedSlug)}` : "";
  const resolvedSuccessPrimaryHref = resolvedNeedSlug ? sourceNeedHref : successPrimaryHref;
  const resolvedSuccessPrimaryLabel = resolvedNeedSlug ? "بازگشت به صفحه نیاز" : successPrimaryLabel;
  const resolvedSuccessPrimaryIsBack = resolvedSuccessPrimaryLabel.includes("بازگشت") || resolvedSuccessPrimaryLabel.includes("برگشت");
  const resolvedSuccessSecondaryHref = resolvedNeedSlug ? "/me?view=campaigns" : successSecondaryHref;
  const resolvedSuccessSecondaryLabel = resolvedNeedSlug ? "همراهی‌های من" : successSecondaryLabel;
  const submissionKey = useRef<string | null>(null);
  const submittingNow = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const stageTypeWarning = useMemo(() => campaignStageTypeWarning(form.stage, form.campaignType), [form.campaignType, form.stage]);
  const fundingSetupValidation = useMemo(() => validateCampaignFinancialTerms({
    campaignType: form.campaignType,
    fundingModel: form.fundingModel,
    targetAmount: form.goalAmount,
    allowOpenSupport: form.allowOpenSupport,
    openSupportMinAmount: form.openSupportMinAmount,
    rewards: [],
    requireRewards: false,
    hasProduct: Boolean(form.productId.trim()),
  }), [form.allowOpenSupport, form.campaignType, form.fundingModel, form.goalAmount, form.openSupportMinAmount, form.productId, form.rewards]);

  const financialValidation = useMemo(() => validateCampaignFinancialTerms({
    campaignType: form.campaignType,
    fundingModel: form.fundingModel,
    targetAmount: form.goalAmount,
    allowOpenSupport: form.allowOpenSupport,
    openSupportMinAmount: form.openSupportMinAmount,
    rewards: form.rewards,
    hasProduct: Boolean(form.productId.trim()),
  }), [form.allowOpenSupport, form.campaignType, form.fundingModel, form.goalAmount, form.openSupportMinAmount, form.productId, form.rewards]);

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function patch(patchValue: Partial<CampaignForm>) {
    setForm((current) => ({ ...current, ...patchValue }));
  }

  function selectCampaignType(nextType: CampaignType) {
    if (financialTermsLocked || nextType === form.campaignType) return;
    const allowed = campaignAllowedRewardKinds(nextType);
    const incompatible = form.rewards.filter((reward) => !allowed.includes(reward.kind));
    if (incompatible.length) {
      const confirmed = window.confirm(`با تغییر نوع همراهی، ${incompatible.length.toLocaleString("fa-IR")} سطح ناسازگار حذف می‌شود. ادامه می‌دهی؟`);
      if (!confirmed) return;
    }
    patch({
      campaignType: nextType,
      fundingModel: defaultFundingModelForCampaignType(nextType),
      allowOpenSupport: nextType === "donation" ? true : form.allowOpenSupport,
      rewards: incompatible.length ? form.rewards.filter((reward) => allowed.includes(reward.kind)) : form.rewards,
    });
  }

  const deliveryMinDate = useMemo(() => {
    const days = Math.max(1, Number(form.durationDays) || 30);
    const date = new Date();
    date.setDate(date.getDate() + days + 1);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }, [form.durationDays]);
  const deliveryDateIsValid = !form.deliveryDate || form.deliveryDate >= deliveryMinDate;

  const formCompletion = useMemo(() => {
    const enteredGoalAmount = Number(normalizeDigits(form.goalAmount).replace(/[^0-9]/g, ""));
    const hasFundingDetails = form.allowOpenSupport || form.rewards.length > 0;
    const checks = [
      form.title.trim().length >= 4,
      Boolean(form.category.trim()),
      Boolean(form.coverImageUrl.trim()),
      enteredGoalAmount >= CAMPAIGN_PAYMENT_MIN,
      hasFundingDetails,
      form.pitch.trim().length >= 30,
      financialValidation.ok,
      form.agreeTerms,
    ];

    if (campaignTypeRequiresProduct(form.campaignType)) {
      checks.push(Boolean(form.productId.trim()));
    }
    if (form.campaignType === "pre-order") {
      checks.push(Boolean(form.deliveryDate) && deliveryDateIsValid);
    }

    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [deliveryDateIsValid, financialValidation.ok, form]);

  function canCompleteStep(target: number = step): boolean {
    if (target === 0) return Boolean(form.title.trim().length >= 4 && form.category.trim() && form.coverImageUrl.trim());
    if (target === 1) return Boolean(form.campaignType && form.durationDays && fundingSetupValidation.ok);
    if (target === 2) {
      const deliveryReady = form.campaignType !== "pre-order" || Boolean(form.deliveryDate && deliveryDateIsValid);
      const financialDetailsReady = financialTermsLocked || (financialValidation.ok && deliveryReady);
      return Boolean(form.pitch.trim().length >= 30 && financialDetailsReady);
    }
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
    if (next < 2) setSettlement(undefined);
    setStep(next);
    window.setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function isValid(): boolean {
    return canCompleteStep(3);
  }

  function missingFieldsForStep(target: number = step): string[] {
    if (target === 3) {
      return Array.from(new Set([
        ...missingFieldsForStep(0),
        ...missingFieldsForStep(1),
        ...missingFieldsForStep(2),
        !form.agreeTerms ? "پذیرش شرایط استفاده" : "",
        !isEditing && !ownerWorkspaceId ? "انتخاب هویت منتشرکننده" : "",
      ].filter(Boolean)));
    }

    const missing: string[] = [];
    if (target === 0) {
      if (form.title.trim().length < 4) missing.push("عنوان همراهی (حداقل ۴ نویسه)");
      if (!form.category.trim()) missing.push("دسته‌بندی همراهی");
      if (!form.coverImageUrl.trim()) missing.push("تصویر کاور");
    }
    if (target === 1) {
      if (!form.campaignType) missing.push("نوع همراهی");
      if (!form.durationDays) missing.push("مدت زمان همراهی");
      if (!fundingSetupValidation.ok) {
        if (fundingSetupValidation.errors.length) missing.push(...fundingSetupValidation.errors);
        else missing.push("اطلاعات مالی همراهی");
      }
    }
    if (target === 2) {
      if (form.pitch.trim().length < 30) missing.push("شرح همراهی (حداقل ۳۰ نویسه)");
      if (!financialTermsLocked && !financialValidation.ok) {
        if (financialValidation.errors.length) missing.push(...financialValidation.errors);
        else missing.push("جزئیات مالی و سطح‌های همراهی");
      }
      if (!financialTermsLocked && form.campaignType === "pre-order" && (!form.deliveryDate || !deliveryDateIsValid)) {
        missing.push("زمان تقریبی تکمیل پروژه");
      }
    }
    return Array.from(new Set(missing.filter(Boolean)));
  }

  const actionMissingFields = missingFieldsForStep(step);

  function appendCampaignUploadOwner(data: FormData) {
    data.append("entityType", isEditing ? "campaign" : "user");
    data.append("entityId", isEditing ? editSlug : "self");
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
      appendCampaignUploadOwner(fd);
      const res = await uploadManagedMedia(fd);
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

  async function uploadGalleryImages(files?: FileList | File[] | null) {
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
        appendCampaignUploadOwner(fd);
        fd.append("title", file.name.replace(/\.[^.]+$/, ""));
        const res = await uploadManagedMedia(fd);
        const data = await res.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
        if (!res.ok || !data.url) {
          setUploadError(data.message || `آپلود ${file.name} ناموفق بود.`);
          continue;
        }
        const title = data.name || file.name;
        uploaded.push({ id: `image-${form.gallery.length + uploaded.length}-${data.url}`, type: "image", src: data.url, title, alt: title });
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
      appendCampaignUploadOwner(fd);
      fd.append("title", file.name.replace(/\.[^.]+$/, ""));
      const res = await uploadManagedMedia(fd);
      const data = await res.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
      if (!res.ok || !data.url) {
        setUploadError(data.message || "آپلود ویدیو ناموفق بود.");
        return;
      }
      const title = data.name || file.name;
      const videoItem: CampaignMediaItem = { id: `video-${data.url}`, type: "video", src: data.url, poster: form.coverImageUrl || undefined, title, alt: title };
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
    if (submittingNow.current) return;
    if (!isValid()) {
      setError("اطلاعات ضروری همراهی کامل نیست.");
      return;
    }
    if (!isEditing && !ownerWorkspaceId) {
      setError("برای ثبت همراهی، هویت منتشرکننده را از بخش «انتشار به نام» انتخاب کن.");
      return;
    }

    const payload = {
      ownerWorkspaceId: isEditing ? undefined : ownerWorkspaceId ?? undefined,
      title: form.title.trim(),
      slug: form.slug.trim() || undefined,
      subtitle: form.subtitle.trim() || undefined,
      summary: form.subtitle.trim() || undefined,
      description: form.pitch.trim(),
      category: form.category.trim() || undefined,
      stage: form.stage.trim() || undefined,
      image: form.coverImageUrl.trim() || undefined,
      gallery: form.gallery,
      videoUrl: form.videoUrl.trim() || undefined,
      videoPosterUrl: form.coverImageUrl.trim() || undefined,
      durationDays: Number(normalizeDigits(form.durationDays).replace(/[^0-9]/g, "")) || undefined,
      type: "hamrahi",
      campaignType: form.campaignType,
      fundingModel: form.fundingModel,
      targetAmount: Number(normalizeDigits(form.goalAmount).replace(/[^0-9]/g, "")) || undefined,
      allowOpenSupport: form.allowOpenSupport,
      openSupportMinAmount: form.allowOpenSupport ? Number(normalizeDigits(form.openSupportMinAmount).replace(/[^0-9]/g, "")) || undefined : undefined,
      risks: form.risks.trim() || undefined,
      refundPolicyNote: form.refundPolicy.trim() || undefined,
      suitableFor: form.suitableFor
        .map((item) => ({ id: item.id, title: item.title.trim(), description: item.description.trim() }))
        .filter((item) => item.title)
        .slice(0, 8),
      suitableForDescription: form.suitableForDescription.trim() || undefined,
      rewards: form.rewards,
      productSlug: form.productId.trim(),
      needSlug: form.needSlug.trim(),
      deliveryDate: form.deliveryDate || undefined,
      acceptPlatformFee: form.agreeTerms,
    };
    const validationIssues = validateCampaignSubmission(payload, { requireBase: true });
    if (validationIssues.length) {
      setError(validationIssues[0].message);
      showDashboardToast({ type: "error", title: "اطلاعات همراهی معتبر نیست", description: validationIssues[0].message });
      return;
    }

    submittingNow.current = true;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(isEditing ? `/api/campaigns/${encodeURIComponent(editSlug)}` : "/api/campaigns", {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...(!isEditing ? { "Idempotency-Key": submissionKey.current ??= crypto.randomUUID() } : {}),
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null) as { ok?: boolean; slug?: string; pendingReview?: boolean; message?: string; error?: string } | null;
      const savedSlug = typeof data?.slug === "string" ? data.slug.trim() : "";
      if (!res.ok || data?.ok !== true || !savedSlug) {
        setError(data?.message || data?.error || "ثبت همراهی در سرور تأیید نشد. دوباره وضعیت درخواست را بررسی کن.");
        return;
      }
      setSubmittedSlug(savedSlug);
      setSubmittedForReview(!isEditing || data.pendingReview === true);
      showDashboardToast({ type: "success", title: isEditing ? data.pendingReview ? "همراهی دوباره برای بررسی ارسال شد" : "همراهی ذخیره شد" : "همراهی ثبت شد و برای بررسی ارسال شد", description: data.pendingReview ? "درخواست در صف بررسی ادمین قرار گرفت." : isEditing ? "تغییرات همراهی ذخیره شد." : "انتشار نهایی پس از بررسی انجام می‌شود." });
      setSubmitted(true);
    } catch {
      setError("ثبت همراهی ناموفق بود. اتصال اینترنت را بررسی کن.");
    } finally {
      submittingNow.current = false;
      setLoading(false);
    }
  }

  if (initialLoading) {
    return (
      <div className={embedded ? "grid min-h-[420px] place-items-center" : "grid min-h-screen place-items-center bg-slate-50"} dir="rtl">
        <div className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-white px-5 py-4 text-sm font-black text-violet-700 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin" /> در حال دریافت اطلاعات همراهی…
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className={embedded ? "w-full pt-10 sm:pt-16" : "min-h-screen bg-slate-50 px-4 py-20 sm:py-24"}>
        <div className="mx-auto max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)]" dir="rtl">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-10 w-10" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">{submittedForReview ? "درخواست همراهی ارسال شد" : "تغییرات همراهی ذخیره شد"}</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">
            {isEditing && !submittedForReview
              ? "اطلاعات جدید ذخیره شد و در مدیریت همراهی در دسترس است."
              : resolvedNeedSlug
                ? "اتصال همراهی به نیاز هم ثبت شد. بعد از تأیید و انتشار، کارت همراهی در صفحه نیاز نمایش داده می‌شود."
                : "تیم رواج همراهی را بررسی می‌کند و بعد از تأیید، صفحه همراهی منتشر می‌شود."}
          </p>
          {submittedSlug ? (
            <p className="mt-3 text-xs font-bold text-slate-500">
              شناسه همراهی: <span dir="ltr" className="inline-block select-all font-mono text-slate-700">{submittedSlug}</span>
            </p>
          ) : null}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link
              href={resolvedSuccessPrimaryHref}
              className={resolvedSuccessPrimaryIsBack ? "ravaj-back-link ravaj-back-link--outlined ravaj-back-link--wide w-full" : "inline-flex h-12 items-center justify-center rounded-2xl bg-violet-700 text-sm font-black text-white transition hover:bg-violet-800"}
            >
              {resolvedSuccessPrimaryIsBack ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              {resolvedSuccessPrimaryLabel}
            </Link>
            {resolvedSuccessSecondaryHref ? (
              <Link href={resolvedSuccessSecondaryHref} className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50">
                {resolvedSuccessSecondaryLabel}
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
        <div className="relative mb-7 overflow-hidden rounded-[2.25rem] border border-violet-900/20 bg-gradient-to-br from-violet-950 via-violet-900 to-fuchsia-900 px-4 py-6 shadow-none sm:px-7 sm:py-8">
          <div className="absolute -left-16 -top-20 h-56 w-56 rounded-full bg-fuchsia-400/15 blur-3xl" />
          <div className="absolute -bottom-24 right-1/3 h-52 w-52 rounded-full bg-sky-300/10 blur-3xl" />
          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
            <div className="text-right text-white">
              <Link href={backHref} className="ravaj-back-link ravaj-back-link--on-dark mb-4">
                <ArrowRight className="h-4 w-4" /> بازگشت به همراهی‌های من
              </Link>
              <p className="text-[11px] font-black text-fuchsia-200">از یک دعوت روشن تا یک همراهی قابل اعتماد</p>
              <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{isEditing ? "ویرایش همراهی" : "ساخت صفحه همراهی"}</h1>
              <p className="mt-3 max-w-2xl text-sm font-bold leading-7 text-violet-100/75">روایت، هدف مالی، رسانه‌ها و هدیه‌ها را همان‌طور وارد کن که بعد از تأیید در صفحه جزئیات همراهی دیده می‌شوند.</p>
              <div className="mt-5 rounded-2xl border border-amber-200/20 bg-amber-300/10 px-4 py-3 text-right text-xs font-bold leading-6 text-amber-100 backdrop-blur">
                <ShieldCheck className="ml-1 inline h-4 w-4 text-amber-300" /> همراهی در رواج سرمایه‌گذاری نیست؛ سود، سهم یا بازده مالی ایجاد نمی‌کند و فقط پاداش مصرفی مشخص دارد.
              </div>
              {resolvedNeedSlug ? (
                <div className="mt-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right text-xs font-black leading-6 text-violet-50 backdrop-blur">
                  این همراهی به یک نیاز متصل است و بعد از تأیید در صفحه همان نیاز نمایش داده خواهد شد.
                  <Link href={sourceNeedHref} className="mr-1 underline decoration-violet-200/60 underline-offset-4">مشاهده نیاز</Link>
                </div>
              ) : null}
            </div>
            <CampaignMiniPreview form={form} completion={formCompletion} />
          </div>
          <div className="relative mt-7"><StepBar step={step} onStepClick={changeStep} canNavigateTo={canNavigateTo} /></div>
        </div>

        {!isEditing ? (
          <div id="campaign-publisher-identity" className="mx-auto mb-6 w-full max-w-2xl scroll-mt-28 px-1 text-center sm:px-0">
            <h2 className="mb-3 text-sm font-black text-violet-800">هویت نمایشی همراهی</h2>
            <PublisherIdentitySelector
              value={ownerWorkspaceId}
              onChange={(id) => {
                if (id === ownerWorkspaceId) return;
                setSettlement(undefined);
                if (ownerWorkspaceId) patch({ productId: "" });
                setOwnerWorkspaceId(id);
              }}
              onIdentityChange={setPublisherIdentity}
              flat
              disabled={loading || uploadingCover || uploadingGallery || uploadingVideo}
            />
            <p className="mx-auto mt-3 max-w-xl text-center text-xs font-medium leading-6 text-slate-500">نام و تصویر شما در صفحه عمومی این مورد به دیگران نمایش داده می‌شود.</p>
          </div>
        ) : null}

        {financialTermsLocked ? (
          <div className="mb-5 flex items-start gap-3 rounded-3xl border border-amber-200 bg-amber-50 px-4 py-4 text-right text-xs font-bold leading-7 text-amber-800 shadow-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p><span className="font-black">شرایط مالی این همراهی قفل شده است.</span> چون حداقل یک پرداخت موفق ثبت شده، نوع همراهی، هدف، حمایت آزاد، مدت، مدل تأمین مالی، سطح‌ها و شرایط تحویل قابل تغییر نیستند. عنوان، محتوا، رسانه‌ها، اتصال‌ها و وضعیت تحویل همچنان قابل ویرایش‌اند.</p>
          </div>
        ) : null}

        <CampaignCreatorVerificationGate key={ownerWorkspaceId ?? "unselected"} workspaceId={ownerWorkspaceId} enabled={!isEditing} allowSubmissionForReview>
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
                    <FieldLabel required>دسته‌بندی</FieldLabel>
                    <SelectInput value={form.category} onChange={(category) => patch({ category })} options={CAMPAIGN_CATEGORIES.map((label) => ({ value: label, label }))} placeholder="دسته‌بندی را انتخاب کن" />
                  </div>
                  <div>
                    <FieldLabel>مرحله ساخت</FieldLabel>
                    <SelectInput value={form.stage} onChange={(stage) => patch({ stage: stage as CampaignStage })} options={CAMPAIGN_STAGE_OPTIONS} />
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="کاور همراهی" description="کاور برای انتشار الزامی است و فقط از مسیر امن رواج بارگذاری می‌شود." icon={<ImageIcon className="h-5 w-5" />}>
                <FileDropPasteArea ariaLabel="کاور همراهی" disabled={uploadingCover} onFiles={(files) => { void uploadCover(files[0]); }} className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-3">
                  {form.coverImageUrl ? (
                    <div className="mb-3 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                      <RuntimeImage src={form.coverImageUrl} alt="تصویر همراهی" className="h-48 w-full object-cover" />
                    </div>
                  ) : (
                    <div className="mb-3 grid h-36 place-items-center rounded-2xl bg-white text-center text-xs font-bold leading-6 text-slate-400 ring-1 ring-slate-100">
                      برای کارت و گالری همراهی یک تصویر مناسب اضافه کن.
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
                </FileDropPasteArea>
              </SectionCard>

              <SectionCard title="گالری و ویدیو" description="تصاویر و ویدیویی که در صفحه جزئیات همراهی نمایش داده می‌شوند." icon={<Images className="h-5 w-5" />}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FileDropPasteArea ariaLabel="گالری همراهی" disabled={uploadingGallery} multiple onFiles={(files) => { void uploadGalleryImages(files); }} className="rounded-2xl">
<label className={cn("flex w-full min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-black text-white transition", uploadingGallery ? "bg-slate-400" : "bg-violet-700 hover:bg-violet-800")}>
                    {uploadingGallery ? <Loader2 className="h-4 w-4 animate-spin" /> : <Images className="h-4 w-4" />}
                    {uploadingGallery ? "در حال آپلود تصاویر…" : "آپلود تصاویر گالری"}
                    <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" disabled={uploadingGallery} onChange={(event) => { void uploadGalleryImages(event.target.files); event.currentTarget.value = ""; }} />
                  </label>
</FileDropPasteArea>
                  <FileDropPasteArea ariaLabel="ویدیوی همراهی" disabled={uploadingVideo} onFiles={(files) => { void uploadVideo(files[0]); }} className="rounded-2xl">
<label className={cn("flex w-full min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-black text-white transition", uploadingVideo ? "bg-slate-400" : "bg-slate-900 hover:bg-slate-800")}>
                    {uploadingVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
                    {uploadingVideo ? "در حال آپلود ویدیو…" : form.videoUrl ? "تغییر ویدیو" : "آپلود ویدیو معرفی"}
                    <input type="file" accept="video/mp4,video/webm" className="hidden" disabled={uploadingVideo} onChange={(event) => { void uploadVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                  </label>
</FileDropPasteArea>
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
                            <RuntimeImage src={item.src} alt={item.alt} className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="inline-flex min-w-0 items-center gap-1 text-xs font-black text-slate-600">
                            {item.type === "video" ? <Video className="h-3.5 w-3.5 shrink-0 text-violet-600" /> : <ImageIcon className="h-3.5 w-3.5 shrink-0 text-violet-600" />}
                            <span className="truncate">{item.title}</span>
                          </span>
                          <button type="button" onClick={() => removeMedia(item.id)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-100 transition hover:bg-rose-50 hover:text-rose-500" aria-label="حذف رسانه">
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
                      <button key={key} type="button" disabled={financialTermsLocked} onClick={() => selectCampaignType(key)} className={cn("flex items-start gap-3 rounded-2xl border p-4 text-right transition", active ? "border-violet-300 bg-violet-50 text-violet-800 ring-1 ring-violet-100" : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/40", financialTermsLocked && "cursor-not-allowed opacity-60")}>
                        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", active ? "bg-violet-600 text-white" : "bg-slate-50 text-slate-400")}><Icon className="h-5 w-5" /></span>
                        <span>
                          <span className="block text-sm font-black">{label}</span>
                          <span className="mt-1 block text-xs font-bold leading-6 opacity-75">{description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                {stageTypeWarning ? (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-800">
                    <span className="font-black">هشدار مرحله ساخت: </span>{stageTypeWarning}
                  </div>
                ) : null}
              </SectionCard>

              <SectionCard title="هدف مالی و بازه زمانی" description="عددها با احتیاط و شفافیت نمایش داده می‌شوند." icon={<CalendarCheck className="h-5 w-5" />}>
                <div>
                  <FieldLabel required>هدف مالی</FieldLabel>
                  <AmountInput value={form.goalAmount} onChange={(goalAmount) => patch({ goalAmount })} placeholder="۵۰۰۰۰۰۰۰" disabled={financialTermsLocked} />
                  <FieldHint>هدف کل همراهی است؛ مبلغ هر سطح در مرحله بعد جداگانه تعیین می‌شود.</FieldHint>
                </div>
                <label className={cn("flex items-start gap-3 rounded-2xl border p-4", form.allowOpenSupport ? "border-violet-200 bg-violet-50" : "border-slate-200 bg-white", financialTermsLocked && "cursor-not-allowed opacity-60")}>
                  <input type="checkbox" checked={form.allowOpenSupport || form.campaignType === "donation"} disabled={financialTermsLocked || form.campaignType === "donation"} onChange={(event) => patch({ allowOpenSupport: event.target.checked })} className="mt-1 h-4 w-4 accent-violet-700" />
                  <span className="min-w-0">
                    <span className="block text-sm font-black text-slate-900">اجازه همراهی بدون دریافت هدیه</span>
                    <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">حامی می‌تواند بدون انتخاب سطح، مبلغ دلخواهی از حداقل تعیین‌شده به بالا پرداخت کند.</span>
                  </span>
                </label>
                {(form.allowOpenSupport || form.campaignType === "donation") ? (
                  <div>
                    <FieldLabel required>حداقل مبلغ حمایت آزاد</FieldLabel>
                    <AmountInput value={form.openSupportMinAmount} onChange={(openSupportMinAmount) => patch({ openSupportMinAmount })} placeholder="۵۰۰۰۰" disabled={financialTermsLocked} />
                    <FieldHint>این مبلغ فقط برای حمایت بدون هدیه است و با مبلغ سطح‌ها تداخل ندارد.</FieldHint>
                  </div>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required>مدت زمان همراهی</FieldLabel>
                    <SelectInput value={form.durationDays} onChange={(durationDays) => patch({ durationDays })} options={DURATION_OPTIONS} disabled={financialTermsLocked} />
                    <FieldHint>{Number(form.durationDays).toLocaleString("fa-IR")} روز</FieldHint>
                  </div>
                  <div>
                    <FieldLabel required={campaignTypeRequiresProduct(form.campaignType)}>محصول مرتبط</FieldLabel>
                    <SelectInput
                      value={form.productId}
                      onChange={(productId) => patch({ productId })}
                      options={[{ value: "", label: "بدون محصول متصل" }, ...availableProducts.flatMap(({ slug, title }) => slug && title ? [{ value: slug, label: title, description: slug }] : [])]}
                      placeholder="یکی از محصولات خودت را انتخاب کن"
                    />
                    {relatedProducts.loading ? <p role="status" className="text-xs text-slate-500">در حال دریافت محصولات…</p> : null}
                    {relatedProducts.error ? <button type="button" className="text-xs text-rose-700 underline" onClick={() => void relatedProducts.reload()}>دریافت دوباره محصولات</button> : null}
                    <FieldHint>برای پیش‌خرید، اتصال محصول الزامی است؛ پیش‌نویس و محصول در حال بررسی خودت هم قابل انتخاب است.</FieldHint>
                  </div>
                  <div>
                    <FieldLabel>نیاز مبنا</FieldLabel>
                    <SelectInput
                      value={form.needSlug}
                      onChange={(needSlug) => patch({ needSlug })}
                      options={[
                        { value: "", label: "بدون نیاز متصل" },
                        ...(form.needSlug && !availableNeeds.some((need) => need.slug === form.needSlug)
                          ? [{ value: form.needSlug, label: "نیاز مبنای این همراهی", description: form.needSlug }]
                          : []),
                        ...availableNeeds.flatMap(({ slug, title }) => slug && title ? [{ value: slug, label: title, description: slug }] : []),
                      ]}
                      placeholder="یک نیاز منتشرشده را انتخاب کن"
                    />
                    {relatedNeeds.loading ? <p role="status" className="text-xs text-slate-500">در حال دریافت نیازها…</p> : null}
                    {relatedNeeds.error ? <button type="button" className="text-xs text-rose-700 underline" onClick={() => void relatedNeeds.reload()}>دریافت دوباره نیازها</button> : null}
                    <FieldHint>اتصال باعث می‌شود همراهی پس از تأیید در صفحه همان نیاز نمایش داده شود.</FieldHint>
                  </div>
                </div>
                <div>
                  <FieldLabel required>مدل تأمین مالی</FieldLabel>
                  <div className="grid gap-3">
                    {FUNDING_MODELS.map(({ key, label, description }) => {
                      const active = form.fundingModel === key;
                      return (
                        <button key={key} type="button" disabled={financialTermsLocked} onClick={() => patch({ fundingModel: key })} className={cn("flex items-start gap-3 rounded-2xl border p-3 text-right transition", active ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white hover:border-violet-200 hover:bg-violet-50/40", financialTermsLocked && "cursor-not-allowed opacity-60")}>
                          <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", active ? "border-violet-700 bg-violet-700" : "border-slate-300")}>{active ? <Check className="h-3 w-3 text-white" /> : null}</span>
                          <span>
                            <span className="block text-sm font-black text-slate-900">{label}</span>
                            <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">{description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-xs font-bold leading-6 text-violet-700">
                    <span className="font-black">سیاست خودکار رواج:</span> {campaignFundingPolicyText(form.fundingModel)}
                  </div>
                </div>
                {!fundingSetupValidation.ok ? (
                  <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600">
                    {fundingSetupValidation.errors.map((item) => <p key={item}>• {item}</p>)}
                  </div>
                ) : null}
              </SectionCard>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <SectionCard title="معرفی همراهی" description="متن اصلی صفحه همراهی؛ باید شفاف و قابل اعتماد باشد." icon={<FileText className="h-5 w-5" />}>
                <div>
                  <FieldLabel required>توضیح همراهی</FieldLabel>
                  <TextArea value={form.pitch} onChange={(pitch) => patch({ pitch })} placeholder="چه چیزی می‌خواهی بسازی و حمایت اولیه دقیقاً چطور به ساخت آن کمک می‌کند؟" rows={7} maxLength={2000} />
                  <FieldHint>حداقل ۳۰ کاراکتر؛ از واژه‌های سود، سهم، تضمین بازده و سرمایه‌گذاری استفاده نکن.</FieldHint>
                </div>
                <AudienceManager
                  items={form.suitableFor}
                  description={form.suitableForDescription}
                  onItemsChange={(suitableFor) => patch({ suitableFor })}
                  onDescriptionChange={(suitableForDescription) => patch({ suitableForDescription })}
                />
                <div>
                  <FieldLabel>ریسک‌ها و چالش‌ها</FieldLabel>
                  <TextArea value={form.risks} onChange={(risks) => patch({ risks })} placeholder="چه ریسک‌هایی وجود دارد و چطور مدیریت می‌شوند؟" rows={4} maxLength={600} />
                </div>
                <div>
                  <FieldLabel>شرایط تکمیلی لغو یا عدم تحویل</FieldLabel>
                  <TextArea value={form.refundPolicy} onChange={(refundPolicy) => patch({ refundPolicy })} placeholder="شرایط تکمیلی‌ای را بنویس که خارج از سیاست خودکار مدل تأمین مالی است." rows={3} maxLength={800} disabled={financialTermsLocked} />
                </div>
                <div>
                  <FieldLabel required={form.campaignType === "pre-order"}>زمان تقریبی تکمیل پروژه</FieldLabel>
                  <JalaliDateInput value={form.deliveryDate} onChange={(deliveryDate) => patch({ deliveryDate })} minDate={deliveryMinDate} disabled={financialTermsLocked} />
                  <FieldHint>مدت همراهی از لحظه انتشار شروع می‌شود؛ زمان تکمیل باید بعد از پایان این بازه باشد و زمان تحویل هر سطح نیز جداگانه ثبت می‌شود.</FieldHint>
                  {!deliveryDateIsValid ? <p className="mt-2 text-xs font-black text-rose-600">زمان تکمیل باید بعد از پایان حداقل بازه همراهی باشد.</p> : null}
                </div>
              </SectionCard>

              <SectionCard title="سطح‌های همراهی و تسویه" description="مبلغ، نوع مزیت، ظرفیت و شیوه تحویل هر سطح را دقیق ثبت کن." icon={<Gift className="h-5 w-5" />}>
                <div>
                  <FieldLabel>هدیه‌های همراهی</FieldLabel>
                  <RewardsManager rewards={form.rewards} setRewards={(rewards) => patch({ rewards })} campaignType={form.campaignType} disabled={financialTermsLocked} />
                </div>
                {!financialValidation.ok ? (
                  <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600">
                    {financialValidation.errors.map((item) => <p key={item}>• {item}</p>)}
                  </div>
                ) : financialValidation.maximumFromRewards != null ? (
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-bold leading-6 text-emerald-700">حداکثر مبلغ قابل جمع‌آوری از سطح‌های محدود: {financialValidation.maximumFromRewards.toLocaleString("fa-IR")} تومان</div>
                ) : null}
                <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-xs font-bold leading-6 text-sky-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>حساب تسویه از تنظیمات حساب سازنده خوانده می‌شود. وضعیت فعلی: <strong>{settlementAccount?.label ?? (settlementNeeded ? "در حال دریافت" : "—")}</strong>. ثبت همراهی ممکن است، اما پرداخت تا تأیید حساب تسویه توسط مدیریت فعال نمی‌شود.</span>
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              {!isEditing ? (
                <div className="lg:col-span-2">
                  <PublisherReviewCard identity={publisherIdentity} contentLabel="همراهی" />
                </div>
              ) : null}
              <SectionCard title="خلاصه همراهی" description="قبل از ارسال برای بررسی، اطلاعات کلیدی را مرور کن." icon={<Eye className="h-5 w-5" />}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ReviewItem label="عنوان" value={form.title} />
                  <ReviewItem label="نوع" value={CAMPAIGN_TYPES.find((item) => item.key === form.campaignType)?.label} />
                  <ReviewItem label="هدف مالی" value={form.goalAmount ? `${Number(form.goalAmount).toLocaleString("fa-IR")} تومان` : "—"} />
                  <ReviewItem label="مدت" value={`${Number(form.durationDays).toLocaleString("fa-IR")} روز از زمان انتشار`} />
                  <ReviewItem label="مدل تأمین مالی" value={FUNDING_MODELS.find((item) => item.key === form.fundingModel)?.label} />
                  {platform.error ? <button type="button" className="text-xs text-rose-700 underline" onClick={() => void platform.reload()}>دریافت دوباره کارمزد</button> : null}
                  <ReviewItem label="کارمزد موفقیت رواج" value={platformFeePercent >= 0 && platformFeePercent <= 30 ? `${platformFeePercent.toLocaleString("fa-IR")}٪ از مبلغ تأمین مالی موفق؛ هزینه ارسال مشمول کارمزد نیست` : platform.loading ? "در حال دریافت…" : "دریافت نشد"} />
                  <ReviewItem label="حمایت آزاد" value={form.allowOpenSupport ? `از ${Number(form.openSupportMinAmount || 0).toLocaleString("fa-IR")} تومان` : "غیرفعال"} />
                  <ReviewItem label="مرحله ساخت" value={campaignStageLabel(form.stage)} />
                  <ReviewItem label="زمان تکمیل پروژه" value={form.deliveryDate || "ثبت نشده"} />
                  <ReviewItem label="سطح‌های همراهی" value={`${form.rewards.length.toLocaleString("fa-IR")} سطح${form.allowOpenSupport ? " + حمایت آزاد" : ""}`} />
                  <ReviewItem label="حداکثر قابل جمع‌آوری از سطح‌های محدود" value={financialValidation.maximumFromRewards == null ? "نامحدود یا وابسته به حمایت آزاد" : `${financialValidation.maximumFromRewards.toLocaleString("fa-IR")} تومان`} />
                  {settlementAccount?.error ? <button type="button" className="text-xs text-rose-700 underline" onClick={() => setSettlementAttempt((attempt) => attempt + 1)}>دریافت دوباره حساب تسویه</button> : null}
                  <ReviewItem label="حساب تسویه" value={settlementAccount?.label ?? (settlementNeeded ? "در حال دریافت" : "—")} />
                  <ReviewItem label="رسانه‌ها" value={`${form.gallery.filter((item) => item.type === "image").length.toLocaleString("fa-IR")} تصویر${form.videoUrl ? " + ویدیو" : ""}`} />
                  <ReviewItem label="نیاز مبنا" value={availableNeeds.find((item) => item.slug === form.needSlug)?.title || form.needSlug || "بدون اتصال"} />
                  <ReviewItem label="محصول مرتبط" value={availableProducts.find((item) => item.slug === form.productId)?.title || form.productId || "بدون اتصال"} />
                </div>
                <ReviewItem label="سیاست مالی" value={campaignFundingPolicyText(form.fundingModel)} />
                <ReviewItem label="شرایط تکمیلی" value={form.refundPolicy || "بدون شرط تکمیلی"} />
                <ReviewItem label="Pitch" value={form.pitch} />
                <ReviewItem
                  label="مناسب برای"
                  value={form.suitableFor.length
                    ? form.suitableFor.map((item) => item.title.trim()).filter(Boolean).join("، ") || form.suitableForDescription || "ثبت نشده"
                    : form.suitableForDescription || "ثبت نشده"}
                />
                <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100">
                  <p className="text-[11px] font-black text-slate-400">جزئیات سطح‌ها</p>
                  <div className="mt-2 space-y-2">
                    {form.rewards.length ? form.rewards.map((reward) => (
                      <div key={reward.id} className="rounded-xl bg-white px-3 py-2 text-xs font-bold leading-6 text-slate-600 ring-1 ring-slate-100">
                        <span className="font-black text-slate-900">{reward.title}</span> — {Number(reward.amount).toLocaleString("fa-IR")} تومان — {reward.kind === "physical" ? "فیزیکی" : reward.kind === "digital" ? "دیجیتال" : reward.kind === "service" ? "خدمت" : "دسترسی"} — {reward.limit ? `ظرفیت ${Number(reward.limit).toLocaleString("fa-IR")}` : "ظرفیت نامحدود"}{reward.perUserLimit ? ` — حداکثر ${Number(reward.perUserLimit).toLocaleString("fa-IR")} برای هر کاربر` : ""} — {reward.requiresShipping ? `ارسال پستی${reward.shippingCost ? ` با هزینه ${Number(reward.shippingCost).toLocaleString("fa-IR")} تومان` : " رایگان"}` : reward.kind === "physical" ? `تحویل حضوری: ${reward.pickupInstructions}` : "تحویل غیرحضوری"} — {campaignRewardDeliveryLabel(Number(reward.deliveryDaysAfterEnd))}
                      </div>
                    )) : <p className="text-xs font-bold text-slate-500">فقط حمایت آزاد فعال است.</p>}
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="قوانین و ارسال" description="همراهی بعد از ارسال وارد صف بررسی می‌شود." icon={<CheckCircle2 className="h-5 w-5" />}>
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800">
                  <ShieldCheck className="ml-1 inline h-4 w-4" /> متن همراهی نباید وعده سود، سهم، بازده مالی یا تضمین سرمایه بدهد.
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-200 hover:bg-violet-50/40">
                  <input type="checkbox" checked={form.agreeTerms} onChange={(event) => patch({ agreeTerms: event.target.checked })} className="mt-1 h-4 w-4 accent-violet-700" />
                  <span className="text-sm font-bold leading-7 text-slate-600">
                    کارمزد موفقیت رواج با نرخ نمایش‌داده‌شده هنگام ثبت، برای همین همراهی Snapshot می‌شود و بعداً با تغییر نرخ عمومی عوض نمی‌شود. همچنین با <Link href="/terms" className="font-black text-violet-700 hover:underline">شرایط استفاده</Link> و <Link href="/privacy" className="font-black text-violet-700 hover:underline">حریم خصوصی</Link> موافقم و تأیید می‌کنم اطلاعات واردشده صحیح است.
                  </span>
                </label>
                {!isValid() ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600 ring-1 ring-rose-100">کاور، اطلاعات مالی سازگار، شرح حداقل ۳۰ کاراکتری و پذیرش قوانین لازم است.</p> : null}
              </SectionCard>
            </div>
          ) : null}

          {error ? <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-600">{error}</div> : null}

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0 || loading} className="ravaj-back-link ravaj-back-link--wide h-12 w-full justify-center disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:justify-self-start">
              <ArrowRight className="h-4 w-4" /> قبلی
            </button>
            {step < STEPS.length - 1 ? (
              <RequiredFieldsTooltip missingFields={actionMissingFields} disabled={!canCompleteStep(step) || loading || uploadingCover || uploadingGallery || uploadingVideo} className="w-full sm:w-auto">
              <button type="button" onClick={() => changeStep(step + 1)} disabled={!canCompleteStep(step) || loading || uploadingCover || uploadingGallery || uploadingVideo} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none sm:w-auto">
                ادامه <ArrowLeft className="h-4 w-4" />
              </button>
              </RequiredFieldsTooltip>
            ) : (
              <RequiredFieldsTooltip missingFields={actionMissingFields} disabled={!isValid() || loading || uploadingCover || uploadingGallery || uploadingVideo || (!isEditing && !ownerWorkspaceId)} className="w-full sm:w-auto">
              <button type="button" onClick={handleSubmit} disabled={!isValid() || loading || uploadingCover || uploadingGallery || uploadingVideo || (!isEditing && !ownerWorkspaceId)} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none sm:w-auto">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {loading ? (isEditing ? "در حال ذخیره…" : "در حال ارسال…") : (isEditing ? "ذخیره تغییرات" : "ارسال برای بررسی")}
              </button>
              </RequiredFieldsTooltip>
            )}
          </div>
        </div>
        </CampaignCreatorVerificationGate>
      </div>
    </div>
  );
}
