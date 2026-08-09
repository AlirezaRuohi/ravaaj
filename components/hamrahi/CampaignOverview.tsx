import { Activity, CheckCircle2, CircleDollarSign, Clock3, Heart, Info, Rocket, ShieldCheck, UsersRound, WalletCards, type LucideIcon } from "lucide-react";
import type { HamrahiSummary } from "@/lib/ravaj-hamrahi";
import { campaignLifecycleLabel } from "@/lib/campaign-finance";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const fundingModelLabels: Record<string, string> = {
  "all-or-nothing": "همه یا هیچ",
  "keep-what-you-raise": "دریافت مبالغ جمع‌شده",
};

const fundStatusLabels: Record<string, string> = {
  held: "مبلغ نزد رواج نگهداری می‌شود",
  collecting: "در حال جمع‌آوری",
  settlement_pending: "در انتظار تسویه",
  settled: "تسویه‌شده",
  refunding: "در حال بازپرداخت",
  refunded: "بازپرداخت‌شده",
  closed: "بسته‌شده",
};

type OverviewItem = Pick<HamrahiSummary, "title" | "subtitle" | "description" | "suitableFor" | "suitableForDescription" | "risks" | "refundPolicy" | "campaignType" | "fundingModel" | "stage" | "minPledge" | "deliveryDate" | "lifecycleStatus" | "fundStatus">;

export function CampaignOverview({ item }: { item: OverviewItem }) {
  const paragraphs = item.description.split(/\n+/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const facts: Array<{ label: string; value: string; icon: LucideIcon } | null> = [
    item.campaignType ? { label: "نوع همراهی", value: item.campaignType, icon: Heart } : null,
    item.fundingModel ? { label: "مدل تأمین مالی", value: fundingModelLabels[item.fundingModel] ?? item.fundingModel, icon: WalletCards } : null,
    item.stage ? { label: "مرحله ساخت", value: item.stage, icon: Rocket } : null,
    item.minPledge ? { label: "حداقل حمایت آزاد", value: `${item.minPledge.toLocaleString("fa-IR")} تومان`, icon: CircleDollarSign } : null,
    item.deliveryDate ? { label: "زمان تحویل", value: new Date(item.deliveryDate).toLocaleDateString("fa-IR"), icon: Clock3 } : null,
    item.lifecycleStatus ? { label: "وضعیت همراهی", value: campaignLifecycleLabel(item.lifecycleStatus), icon: Activity } : null,
    item.fundStatus ? { label: "وضعیت وجوه", value: fundStatusLabels[item.fundStatus] ?? "وضعیت مالی در حال بررسی است", icon: WalletCards } : null,
  ];
  const visibleFacts = facts.filter((fact): fact is NonNullable<typeof fact> => Boolean(fact));
  const audienceItems = item.suitableFor ?? [];
  const hasAudience = Boolean(item.suitableForDescription || audienceItems.length);
  const details: Array<{ title: string; body: string; icon: LucideIcon; tone: string } | null> = [
    item.risks ? { title: "ریسک‌ها و محدودیت‌ها", body: item.risks, icon: ShieldCheck, tone: "bg-rose-50 text-rose-700 ring-rose-100" } : null,
    item.refundPolicy ? { title: "شرایط بازگشت وجه", body: item.refundPolicy, icon: WalletCards, tone: "bg-emerald-50 text-emerald-700 ring-emerald-100" } : null,
  ];
  const visibleDetails = details.filter((detail): detail is NonNullable<typeof detail> => Boolean(detail));

  return (
    <section id="intro" className="section-card scroll-mt-24 rounded-[2rem] border border-violet-100 bg-white p-4 shadow-[0_18px_55px_rgba(76,29,149,0.055)] sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="max-w-4xl text-right">
        <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700"><Info className="h-4 w-4" /> درباره این همراهی</span>
        <h2 className="mt-4 text-2xl font-black text-slate-950 md:text-3xl">{item.title}</h2>
        {item.subtitle ? <p className="mt-2 text-sm font-bold leading-7 text-violet-700">{item.subtitle}</p> : null}
        <div className="mt-5 space-y-4 text-sm font-semibold leading-8 text-slate-600">
          {(paragraphs.length ? paragraphs : ["سازنده هنوز شرح تکمیلی این همراهی را ثبت نکرده است."]).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </div>

      {visibleFacts.length ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleFacts.map((fact) => {
            const Icon = fact.icon;
            return <div key={fact.label} className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/45 p-4 text-right"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-violet-700 shadow-sm"><Icon className="h-4.5 w-4.5" /></span><div><p className="text-[10px] font-black text-slate-400">{fact.label}</p><p className="mt-1 text-sm font-black text-slate-800">{fact.value}</p></div></div>;
          })}
        </div>
      ) : null}

      {hasAudience ? (
        <div className="mt-6 overflow-hidden rounded-[1.8rem] border border-violet-100 bg-gradient-to-br from-violet-50/80 via-white to-sky-50/55">
          <div className="flex items-start gap-3 border-b border-violet-100/80 px-5 py-5 text-right sm:px-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm ring-1 ring-violet-100"><UsersRound className="h-5 w-5" /></span>
            <div>
              <h3 className="text-base font-black text-slate-950 sm:text-lg">مناسب چه کسانی است؟</h3>
              {item.suitableForDescription ? <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-7 text-slate-600">{item.suitableForDescription}</p> : null}
            </div>
          </div>
          {audienceItems.length ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
              {audienceItems.map((audience, index) => (
                <article key={audience.id || `${audience.title}-${index}`} className="flex items-start gap-3 rounded-2xl border border-white bg-white/90 p-4 text-right shadow-[0_10px_30px_rgba(76,29,149,0.06)] ring-1 ring-violet-50">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><CheckCircle2 className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-black leading-6 text-slate-900">{audience.title}</h4>
                    {audience.description ? <p className="mt-1.5 whitespace-pre-line text-xs font-semibold leading-6 text-slate-500">{audience.description}</p> : null}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {visibleDetails.length ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {visibleDetails.map((detail) => {
            const Icon = detail.icon;
            return <article key={detail.title} className="rounded-3xl border border-slate-100 bg-white p-5 text-right shadow-sm"><span className={cn("grid h-11 w-11 place-items-center rounded-2xl ring-1", detail.tone)}><Icon className="h-5 w-5" /></span><h3 className="mt-4 text-sm font-black text-slate-950">{detail.title}</h3><p className="mt-2 whitespace-pre-line text-sm font-semibold leading-7 text-slate-600">{detail.body}</p></article>;
          })}
        </div>
      ) : null}
    </section>
  );
}
