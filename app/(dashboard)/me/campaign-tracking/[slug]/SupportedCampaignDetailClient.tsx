"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Gift,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  PackageCheck,
  ReceiptText,
  Rocket,
  Truck,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

import { RuntimeImage } from "@/components/media/RuntimeImage";
import type { TrackedCampaign, TrackedCampaignPayment } from "@/lib/campaign-tracking-types";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toFa(value: number) {
  return value.toLocaleString("fa-IR");
}

function faDate(value: string | null) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function paymentStatus(status: string) {
  const labels: Record<string, string> = {
    created: "ایجادشده",
    pending_gateway: "در انتظار پرداخت",
    success: "پرداخت موفق",
    failed: "ناموفق",
    refunded: "بازپرداخت‌شده",
  };
  const className = status === "success"
    ? "bg-emerald-50 text-emerald-700"
    : status === "refunded"
      ? "bg-sky-50 text-sky-700"
      : status === "failed"
        ? "bg-rose-50 text-rose-700"
        : "bg-amber-50 text-amber-700";
  return { label: labels[status] ?? status, className };
}

function fulfillmentStatus(status: string) {
  const labels: Record<string, string> = {
    pending_preparation: "در انتظار آماده‌سازی",
    ready_to_ship: "آماده ارسال",
    shipped: "ارسال‌شده",
    delivered: "تحویل‌شده",
    returned: "برگشتی",
    canceled: "لغوشده",
    digital_ready: "فایل آماده",
    digital_delivered: "دیجیتال تحویل‌شده",
    service_scheduled: "خدمت زمان‌بندی‌شده",
    service_completed: "خدمت انجام‌شده",
    ready_for_pickup: "آماده دریافت حضوری",
    picked_up: "تحویل حضوری انجام شد",
    no_fulfillment_required: "بدون نیاز به تحویل",
  };
  const complete = [
    "delivered",
    "digital_delivered",
    "service_completed",
    "picked_up",
    "no_fulfillment_required",
  ].includes(status);
  const failed = ["returned", "canceled"].includes(status);
  return {
    label: labels[status] ?? "در انتظار آماده‌سازی",
    className: complete
      ? "bg-emerald-50 text-emerald-700"
      : failed
        ? "bg-rose-50 text-rose-700"
        : "bg-sky-50 text-sky-700",
  };
}

function fundingModelLabel(value: string) {
  return value === "all-or-nothing"
    ? "همه یا هیچ"
    : value === "keep-what-you-raise"
      ? "حفظ مبالغ جمع‌شده"
      : value || "تعیین نشده";
}

function fundStatusLabel(value: string) {
  const labels: Record<string, string> = {
    collecting: "در حال جمع‌آوری",
    held: "وجوه نگه‌داری‌شده",
    settlement_pending: "در انتظار تسویه",
    processing: "در حال تسویه",
    settled: "تسویه‌شده",
    refund_pending: "در انتظار بازپرداخت",
    refunded: "بازپرداخت‌شده",
    recovery_due: "نیازمند بازیابی وجه",
    closed: "بسته‌شده",
    rejected: "ردشده",
  };
  return labels[value] ?? (value || "تعیین نشده");
}

function rewardKindLabel(value: string | null) {
  const labels: Record<string, string> = {
    physical: "هدیه فیزیکی",
    digital: "هدیه دیجیتال",
    service: "خدمت",
    access: "دسترسی ویژه",
    donation: "همراهی بدون هدیه",
  };
  return value ? labels[value] ?? value : "بدون هدیه";
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: "violet" | "emerald" | "sky" | "orange";
}) {
  const tones = {
    violet: "bg-violet-50 text-violet-700",
    emerald: "bg-emerald-50 text-emerald-700",
    sky: "bg-sky-50 text-sky-700",
    orange: "bg-orange-50 text-orange-700",
  };
  return (
    <article className="support-detail-card p-4 text-right sm:p-5">
      <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tones[tone])}><Icon className="h-5 w-5" /></span>
      <p className="mt-4 text-[11px] font-bold text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-black text-slate-950">{value}</p>
      <p className="mt-1 text-[10px] font-bold leading-5 text-slate-500">{detail}</p>
    </article>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-3 last:border-0">
      <span className="text-[11px] font-bold text-slate-400">{label}</span>
      <span className="max-w-[65%] text-left text-[11px] font-black leading-6 text-slate-700">{value}</span>
    </div>
  );
}

function PaymentCard({
  payment,
  copiedCode,
  onCopy,
}: {
  payment: TrackedCampaignPayment;
  copiedCode: string | null;
  onCopy: (code: string) => void;
}) {
  const paymentState = paymentStatus(payment.status);
  const deliveryState = fulfillmentStatus(payment.fulfillmentStatus);
  const address = [payment.shippingProvince, payment.shippingCity, payment.shippingAddress]
    .filter(Boolean)
    .join("، ");

  return (
    <article className="rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-2.5 py-1 text-[9px] font-black", paymentState.className)}>{paymentState.label}</span>
            <span className={cn("rounded-full px-2.5 py-1 text-[9px] font-black", deliveryState.className)}>{deliveryState.label}</span>
          </div>
          <h3 className="mt-3 text-sm font-black text-slate-950">{payment.rewardTitle || payment.title}</h3>
          <p className="mt-1 text-[10px] font-bold text-slate-400">{faDate(payment.createdAt)} · سفارش {payment.orderCode}</p>
        </div>
        <div className="shrink-0 rounded-2xl bg-violet-50 px-3 py-2 text-left">
          <p className="text-[9px] font-bold text-violet-400">مبلغ پرداخت</p>
          <p className="mt-1 text-sm font-black text-violet-700">{toFa(payment.amount)} تومان</p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="text-[9px] font-bold text-slate-400">سهم همراهی</p>
          <p className="mt-1 text-xs font-black text-emerald-700">{toFa(payment.contributionAmount)} تومان</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="text-[9px] font-bold text-slate-400">هزینه ارسال</p>
          <p className="mt-1 text-xs font-black text-slate-700">{payment.shippingCost > 0 ? `${toFa(payment.shippingCost)} تومان` : "بدون هزینه"}</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="text-[9px] font-bold text-slate-400">نوع هدیه</p>
          <p className="mt-1 text-xs font-black text-slate-700">{rewardKindLabel(payment.rewardKind)}</p>
        </div>
      </div>

      {payment.rewardDescription || payment.rewardDeliveryEstimate || payment.rewardPickupInstructions ? (
        <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/35 p-3.5">
          {payment.rewardDescription ? <p className="text-[11px] font-bold leading-6 text-slate-600">{payment.rewardDescription}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-black text-violet-700">
            {payment.rewardDeliveryEstimate ? <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-violet-100">تحویل: {payment.rewardDeliveryEstimate}</span> : null}
            {payment.rewardPickupInstructions ? <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-violet-100">تحویل حضوری</span> : null}
          </div>
        </div>
      ) : null}

      {payment.trackingCode || payment.carrier || address || payment.postalCode ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-sky-100 bg-sky-50/45 p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-black text-sky-700"><Truck className="h-4 w-4" /> پیگیری ارسال</div>
            <div className="mt-2 space-y-1 text-[10px] font-bold leading-5 text-slate-500">
              {payment.carrier ? <p>شرکت حمل: <b className="text-slate-700">{payment.carrier}</b></p> : null}
              {payment.trackingCode ? (
                <button
                  type="button"
                  onClick={() => onCopy(payment.trackingCode!)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-2.5 py-1.5 font-black text-sky-700 ring-1 ring-sky-100 transition hover:bg-sky-100"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {payment.trackingCode}
                  {copiedCode === payment.trackingCode ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : null}
                </button>
              ) : null}
              {payment.fulfilledAt ? <p>زمان انجام: <b className="text-slate-700">{faDate(payment.fulfilledAt)}</b></p> : null}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-black text-slate-700"><MapPin className="h-4 w-4 text-violet-600" /> مقصد تحویل</div>
            <div className="mt-2 text-[10px] font-bold leading-6 text-slate-500">
              {payment.recipientName ? <p>{payment.recipientName}</p> : null}
              {address ? <p>{address}</p> : null}
              {payment.postalCode ? <p>کدپستی: <span dir="ltr">{payment.postalCode}</span></p> : null}
              {!payment.recipientName && !address && !payment.postalCode ? <p>برای این هدیه نشانی لازم نیست.</p> : null}
            </div>
          </div>
        </div>
      ) : null}

      {payment.fulfillmentNote ? <p className="mt-3 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[10px] font-bold leading-5 text-amber-800">یادداشت تحویل: {payment.fulfillmentNote}</p> : null}
    </article>
  );
}

export default function SupportedCampaignDetailClient({
  initialCampaign,
}: {
  initialCampaign: TrackedCampaign;
}) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const campaign = initialCampaign;
  const successfulPayments = campaign.myPayments.filter((payment) => payment.success);
  const latestGift = successfulPayments.find((payment) => payment.rewardTitle) ?? null;
  const visibleUpdates = showAllUpdates ? campaign.updates : campaign.updates.slice(0, 5);
  const activeRoadmapIndex = campaign.roadmap.findIndex((stage) => stage.status === "active");

  async function copyTrackingCode(code: string) {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      setCopiedCode(null);
    }
  }

  return (
    <main dir="rtl" className="supported-campaign-detail min-h-screen bg-[radial-gradient(circle_at_10%_0%,rgba(221,214,254,.45),transparent_32%),linear-gradient(180deg,#faf9ff_0%,#f7f7fb_46%,#fbfbfd_100%)] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-violet-100/80 bg-white/90 backdrop-blur-2xl">
        <div className="mx-auto flex min-h-16 w-full max-w-[1500px] items-center justify-between gap-3 px-3 sm:px-5 md:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/me?view=campaign-tracking" aria-label="بازگشت به همراهی‌های حمایت‌شده" className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 ring-1 ring-violet-100 transition hover:bg-violet-100">
              <Image src="/icons/ravaj.svg" alt="" width={34} height={34} unoptimized className="h-8 w-8 object-contain" />
            </Link>
            <div className="min-w-0 text-right">
              <div className="flex items-center gap-2 text-[10px] font-black text-violet-700"><Gift className="h-3.5 w-3.5" /> جزئیات حمایت</div>
              <p className="mt-0.5 truncate text-sm font-black text-slate-900">{campaign.title}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/me" className="hidden h-10 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 text-[11px] font-black text-slate-600 transition hover:bg-violet-50 hover:text-violet-700 sm:inline-flex"><LayoutDashboard className="h-4 w-4" /> داشبورد</Link>
            <Link href="/me?view=campaign-tracking" className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-violet-700 px-3.5 text-[11px] font-black text-white transition hover:bg-violet-800">همراهی‌های من <ArrowLeft className="h-4 w-4" /></Link>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1500px] space-y-5 px-3 pb-12 pt-4 sm:px-5 sm:pt-5 md:px-6 xl:px-8">
        <section className="support-detail-card overflow-hidden">
          <div className="grid lg:grid-cols-[minmax(0,1.08fr)_minmax(360px,.92fr)]">
            <div className="relative min-h-[280px] overflow-hidden bg-gradient-to-br from-violet-100 via-white to-fuchsia-50 lg:order-2 lg:min-h-[420px]">
              {campaign.image ? (
                <RuntimeImage src={campaign.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-violet-700"><Rocket className="h-20 w-20" /></span>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent" />
              <div className="absolute bottom-4 right-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-white/92 px-3 py-1.5 text-[10px] font-black text-violet-700 backdrop-blur">{campaign.statusLabel}</span>
                {campaign.supported ? <span className="rounded-full bg-rose-500/92 px-3 py-1.5 text-[10px] font-black text-white backdrop-blur">حمایت‌شده</span> : null}
                {campaign.following ? <span className="rounded-full bg-sky-500/92 px-3 py-1.5 text-[10px] font-black text-white backdrop-blur">دنبال‌شده</span> : null}
              </div>
            </div>

            <div className="flex flex-col justify-center p-5 text-right sm:p-7 lg:order-1 xl:p-9">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-[10px] font-black text-violet-700"><Rocket className="h-3.5 w-3.5" /> {campaign.stage}</span>
              <h1 className="mt-4 text-2xl font-black leading-[1.55] text-slate-950 sm:text-3xl">{campaign.title}</h1>
              <p className="mt-2 text-xs font-bold text-slate-400">{campaign.maker} · {campaign.makerRole}</p>
              {campaign.summary ? <p className="mt-4 text-sm font-semibold leading-8 text-slate-600">{campaign.summary}</p> : null}

              <div className="mt-6 rounded-3xl border border-violet-100 bg-violet-50/45 p-4">
                <div className="mb-2 flex items-center justify-between gap-3 text-[11px] font-black">
                  <span className="text-violet-700">{toFa(campaign.collected)} از {toFa(campaign.goal)} تومان</span>
                  <span className="text-slate-600">{toFa(campaign.progress)}٪</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-violet-100">
                  <div className="h-full rounded-full bg-gradient-to-l from-violet-700 to-fuchsia-500" style={{ width: `${Math.max(campaign.progress > 0 ? 3 : 0, campaign.progress)}%` }} />
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-[10px] font-black text-slate-500">
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-violet-600" /> {toFa(campaign.supporters)} همراه</span>
                  {campaign.daysLeft != null ? <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-amber-500" /> {toFa(campaign.daysLeft)} روز باقی‌مانده</span> : null}
                  <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5 text-sky-600" /> {toFa(campaign.discussionsCount)} گفت‌وگو</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={campaign.href} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800">صفحه عمومی همراهی <ExternalLink className="h-4 w-4" /></Link>
                <Link href={`${campaign.href}#discussions`} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"><MessageCircle className="h-4 w-4" /> گفت‌وگوها</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-3 min-[520px]:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="مجموع حمایت من" value={`${toFa(campaign.myContribution)} تومان`} detail="بدون محاسبه هزینه ارسال" icon={WalletCards} tone="emerald" />
          <MetricCard label="پرداخت موفق" value={toFa(successfulPayments.length)} detail={`${toFa(campaign.myPayments.length)} تلاش پرداخت ثبت‌شده`} icon={ReceiptText} tone="violet" />
          <MetricCard label="پیشرفت همراهی" value={`${toFa(campaign.progress)}٪`} detail={`${toFa(campaign.collected)} تومان جمع‌آوری‌شده`} icon={CircleDollarSign} tone="sky" />
          <MetricCard label="آخرین فعالیت" value={faDate(campaign.lastActivityAt)} detail={`${toFa(campaign.updates.length)} آپدیت از سازنده`} icon={Bell} tone="orange" />
        </section>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <section className="support-detail-card p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3 text-right">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><ReceiptText className="h-5 w-5" /></span>
                <div>
                  <h2 className="text-lg font-black text-slate-950">پرداخت‌ها و هدیه‌های من</h2>
                  <p className="mt-1 text-xs font-bold leading-6 text-slate-500">رسید حمایت، هدیه انتخاب‌شده و وضعیت تحویل هر پرداخت.</p>
                </div>
              </div>
              {campaign.myPayments.length > 0 ? (
                <div className="space-y-3">
                  {campaign.myPayments.map((payment) => (
                    <PaymentCard key={payment.orderCode} payment={payment} copiedCode={copiedCode} onCopy={copyTrackingCode} />
                  ))}
                </div>
              ) : (
                <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/35 px-4 py-8 text-center">
                  <Gift className="mx-auto h-7 w-7 text-violet-600" />
                  <p className="mt-3 text-sm font-black text-slate-700">برای این همراهی پرداختی ثبت نشده است.</p>
                  <p className="mt-1 text-[11px] font-bold leading-6 text-slate-500">این همراهی را حمایت یا دنبال کرده‌ای، اما هنوز هدیه‌ای انتخاب نکرده‌ای.</p>
                </div>
              )}
            </section>

            <section className="support-detail-card p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3 text-right">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Compass className="h-5 w-5" /></span>
                <div>
                  <h2 className="text-lg font-black text-slate-950">مسیر ساخت همراهی</h2>
                  <p className="mt-1 text-xs font-bold leading-6 text-slate-500">مراحل انجام‌شده، مرحله جاری و برنامه‌های بعدی سازنده.</p>
                </div>
              </div>
              {campaign.roadmap.length > 0 ? (
                <ol className="space-y-0">
                  {campaign.roadmap.map((stage, index) => {
                    const done = stage.status === "done";
                    const active = stage.status === "active";
                    return (
                      <li key={stage.id} className="relative flex gap-3 pb-6 last:pb-0">
                        {index < campaign.roadmap.length - 1 ? <span className={cn("absolute right-[17px] top-9 h-[calc(100%-1.25rem)] w-0.5", done || index < activeRoadmapIndex ? "bg-emerald-200" : "bg-slate-200")} /> : null}
                        <span className={cn("relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full ring-4 ring-white", done ? "bg-emerald-500 text-white" : active ? "bg-violet-700 text-white" : "bg-slate-200 text-slate-500")}>
                          {done ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                        </span>
                        <div className="min-w-0 pt-1 text-right">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className={cn("text-sm font-black", stage.status === "planned" ? "text-slate-400" : "text-slate-900")}>{stage.title}</h3>
                            {active ? <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-black text-violet-700">در حال انجام</span> : null}
                          </div>
                          {stage.description ? <p className="mt-1 text-[11px] font-semibold leading-6 text-slate-500">{stage.description}</p> : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-400">سازنده هنوز مسیر ساختی منتشر نکرده است.</p>
              )}
            </section>

            <section className="support-detail-card p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3 text-right">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-700"><Bell className="h-5 w-5" /></span>
                <div>
                  <h2 className="text-lg font-black text-slate-950">آپدیت‌های سازنده</h2>
                  <p className="mt-1 text-xs font-bold leading-6 text-slate-500">آخرین گزارش‌ها و خبرهای مسیر اجرای همراهی.</p>
                </div>
              </div>
              {campaign.updates.length > 0 ? (
                <div className="space-y-3">
                  {visibleUpdates.map((update) => (
                    <article key={update.id} className="relative rounded-3xl border border-slate-100 bg-white p-4 pr-5 text-right shadow-sm">
                      <span className="absolute right-0 top-4 h-[calc(100%-2rem)] w-1 rounded-full bg-violet-500" />
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="text-sm font-black text-slate-950">{update.title}</h3>
                        <span className="text-[10px] font-bold text-slate-400">{faDate(update.createdAt)}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-[11px] font-semibold leading-7 text-slate-600">{update.body}</p>
                    </article>
                  ))}
                  {campaign.updates.length > 5 ? (
                    <button type="button" onClick={() => setShowAllUpdates((value) => !value)} className="inline-flex h-11 w-full items-center justify-center rounded-2xl bg-violet-50 text-xs font-black text-violet-700 transition hover:bg-violet-100">
                      {showAllUpdates ? "نمایش کمتر" : `نمایش همه ${toFa(campaign.updates.length)} آپدیت`}
                    </button>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-400">هنوز آپدیتی از طرف سازنده منتشر نشده است.</p>
              )}
            </section>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-24">
            <section className="support-detail-card p-4 text-right sm:p-5">
              <div className="flex items-center gap-2"><Rocket className="h-4 w-4 text-violet-700" /><h2 className="text-sm font-black text-slate-950">خلاصه همراهی</h2></div>
              <div className="mt-3">
                <DetailRow label="مدل تأمین مالی" value={fundingModelLabel(campaign.fundingModel)} />
                <DetailRow label="وضعیت وجوه" value={fundStatusLabel(campaign.fundStatus)} />
                <DetailRow label="پایان همراهی" value={faDate(campaign.endAt)} />
                <DetailRow label="زمان تحویل وعده‌داده‌شده" value={faDate(campaign.deliveryDate)} />
                <DetailRow label="دریافت حمایت جدید" value={campaign.paymentEnabled ? "فعال" : "غیرفعال"} />
                <DetailRow label="تعداد همراهان" value={toFa(campaign.supporters)} />
              </div>
            </section>

            <section className="support-detail-card p-4 text-right sm:p-5">
              <div className="flex items-center gap-2"><PackageCheck className="h-4 w-4 text-emerald-700" /><h2 className="text-sm font-black text-slate-950">آخرین هدیه من</h2></div>
              {latestGift ? (
                <div className="mt-4">
                  <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[9px] font-black", fulfillmentStatus(latestGift.fulfillmentStatus).className)}>{fulfillmentStatus(latestGift.fulfillmentStatus).label}</span>
                  <h3 className="mt-3 text-sm font-black text-slate-900">{latestGift.rewardTitle}</h3>
                  <p className="mt-1 text-[10px] font-bold text-slate-400">{rewardKindLabel(latestGift.rewardKind)}</p>
                  {latestGift.rewardDeliveryEstimate ? <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-[10px] font-bold leading-6 text-slate-600">زمان تحویل: {latestGift.rewardDeliveryEstimate}</p> : null}
                  {latestGift.trackingCode ? (
                    <button type="button" onClick={() => copyTrackingCode(latestGift.trackingCode!)} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-sky-50 text-[10px] font-black text-sky-700 transition hover:bg-sky-100"><Copy className="h-4 w-4" /> کد رهگیری {latestGift.trackingCode}</button>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-[11px] font-bold leading-6 text-slate-500">برای این همراهی هدیه‌ای ثبت نشده است.</p>
              )}
            </section>

            <section className="support-detail-card p-4 text-right sm:p-5">
              <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-orange-600" /><h2 className="text-sm font-black text-slate-950">دسترسی سریع</h2></div>
              <div className="mt-3 space-y-2">
                <Link href={campaign.href} className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3.5 text-[11px] font-black text-violet-700 transition hover:bg-violet-100"><span className="inline-flex items-center gap-2"><ExternalLink className="h-4 w-4" /> صفحه عمومی همراهی</span><ArrowLeft className="h-4 w-4" /></Link>
                <Link href={`${campaign.href}#discussions`} className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-sky-50 px-3.5 text-[11px] font-black text-sky-700 transition hover:bg-sky-100"><span className="inline-flex items-center gap-2"><MessageCircle className="h-4 w-4" /> گفت‌وگوهای همراهی</span><ArrowLeft className="h-4 w-4" /></Link>
                <Link href="/me?view=payments" className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-3.5 text-[11px] font-black text-emerald-700 transition hover:bg-emerald-100"><span className="inline-flex items-center gap-2"><ReceiptText className="h-4 w-4" /> همه پرداخت‌ها</span><ArrowLeft className="h-4 w-4" /></Link>
              </div>
            </section>
          </aside>
        </div>
      </div>

      <style jsx global>{`
        .supported-campaign-detail button:not(:disabled) { cursor: pointer; }
        .supported-campaign-detail .support-detail-card {
          border: 1px solid rgba(237, 233, 254, 0.96);
          background: rgba(255, 255, 255, 0.92);
          border-radius: 1.65rem;
          box-shadow: 0 18px 58px rgba(76, 29, 149, 0.06);
          backdrop-filter: blur(18px);
        }
        @media (max-width: 640px) {
          .supported-campaign-detail .support-detail-card {
            border-radius: 1.25rem;
            box-shadow: 0 12px 34px rgba(76, 29, 149, 0.05);
          }
        }
      `}</style>
    </main>
  );
}
