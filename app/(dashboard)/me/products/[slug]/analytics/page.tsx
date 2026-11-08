import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  BarChart3,
  ChartNoAxesCombined,
  Download,
  ExternalLink,
  Eye,
  LockKeyhole,
  MousePointerClick,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getSessionUserId } from "@/lib/auth/session";
import { getMakerProductAnalytics, canExportMakerAnalytics } from "@/lib/product-analytics/maker-reports";
import { MAKER_PRODUCT_ANALYTICS_ENABLED } from "@/lib/product-analytics/owner-visibility";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ days?: string | string[] }>;
};

const sourceLabels: Record<string, string> = {
  search: "جست‌وجو",
  social: "شبکه اجتماعی",
  referral: "ارجاع",
  campaign: "کمپین",
  direct_or_unknown: "مستقیم / نامشخص",
};

function faNumber(value: number | null | undefined) {
  return Number(value ?? 0).toLocaleString("fa-IR");
}

function percent(value: number | null | undefined) {
  return value == null ? "—" : `${(value * 100).toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪`;
}

function coverageLabel(value: string) {
  if (value === "complete") return "پوشش کامل";
  if (value === "partial") return "پوشش ناقص";
  return "داده کافی نیست";
}

function coverageTone(value: string) {
  if (value === "complete") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (value === "partial") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

export default async function MakerProductAnalyticsPage({ params, searchParams }: Props) {
  // This page is temporarily unavailable until a deliberate owner-analytics dashboard is ready.
  if (!MAKER_PRODUCT_ANALYTICS_ENABLED) notFound();
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me");

  const { slug } = await params;
  const query = await searchParams;
  const requestedDays = Array.isArray(query.days) ? query.days[0] : query.days;
  const analytics = await getMakerProductAnalytics({
    userId,
    slug: decodeURIComponent(slug),
    requestedDays,
    includeSources: true,
  });
  if (!analytics) notFound();

  const { product, access, days, report, today, comparisonAvailable, sources } = analytics;
  const summary = report.summary;
  const metadata = report.metadata;
  const exportAllowed = canExportMakerAnalytics(access);
  const maxViews = Math.max(1, ...report.series.map((item) => item.validViews ?? 0));
  const collectionHealth =
    metadata.collectionHealth.reason === "ingestion_disabled" ? "ثبت رویداد غیرفعال است" :
    metadata.collectionHealth.reason === "ingestion_errors" ? "اختلال در ثبت رویداد" :
    metadata.collectionHealth.state === "healthy" ? "جمع آوری سالم" :
    "وضعیت جمع آوری نامشخص است";

  return (
    <main dir="rtl" className="w-full">
      <div className="w-full">
        <DashboardPageHeader
          eyebrow="تحلیل محصول"
          title={product.title}
          subtitle="داده‌های واقعی بازدید، کلیک و تعامل محصول؛ بازه قابل مشاهده بر اساس پلن Workspace اعمال می‌شود."
          icon={ChartNoAxesCombined}
          actions={(
            <>
              <span className="inline-flex h-11 items-center rounded-xl bg-violet-50 px-4 text-xs font-black text-violet-800">
                {access.planName} · تاریخچه تا {access.historyDays.toLocaleString("fa-IR")} روز
              </span>
              <Link href={`/products/${encodeURIComponent(product.slug)}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 no-underline">
                صفحه عمومی <ExternalLink className="h-4 w-4" />
              </Link>
              {exportAllowed ? (
                <a href={`/api/me/products/${encodeURIComponent(product.slug)}/analytics/export?days=${days.effective}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white no-underline">
                  خروجی CSV <Download className="h-4 w-4" />
                </a>
              ) : null}
            </>
          )}
        />

        <div className="mt-4 flex flex-wrap gap-2">
          {[7, 30, 90, 180, 365].map((rangeDays) => {
            const locked = rangeDays > access.historyDays;
            const active = days.effective === rangeDays;
            if (locked) {
              return (
                <span key={rangeDays} className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-black text-slate-400">
                  <LockKeyhole className="h-3.5 w-3.5" /> {rangeDays.toLocaleString("fa-IR")} روز
                </span>
              );
            }
            return (
              <Link key={rangeDays} href={`?days=${rangeDays}`} className={`inline-flex h-10 items-center rounded-xl px-3 text-xs font-black no-underline ${active ? "bg-violet-700 text-white" : "border border-violet-100 bg-white text-violet-700"}`}>
                {rangeDays.toLocaleString("fa-IR")} روز
              </Link>
            );
          })}
        </div>

        {days.clamped ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-900">
            بازهٔ درخواستی از سقف پلن بیشتر بود؛ گزارش روی {days.effective.toLocaleString("fa-IR")} روز محدود شد. برای تاریخچه بیشتر رواج پلاس لازم است.
          </div>
        ) : null}

        <div className={`mt-4 rounded-2xl border p-4 text-xs font-black leading-6 ${coverageTone(metadata.coverage)}`}>
          <span>{coverageLabel(metadata.coverage)}</span>
          {metadata.dataStartAt ? <span> · شروع داده قابل اتکا: {new Date(metadata.dataStartAt).toLocaleDateString("fa-IR")}</span> : null}
          {metadata.aggregationLagMinutes != null ? <span> · تأخیر تجمیع: {metadata.aggregationLagMinutes.toLocaleString("fa-IR")} دقیقه</span> : null}
        </div>

        <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
          <div>
            <h2 className="text-sm font-black text-slate-900">بازدید امروز تا این لحظه</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">بر اساس ساعت تهران؛ جدا از روزهای کامل گذشته</p>
            {today.coverage !== "complete" ? (
              <p className="mt-1 text-xs font-bold text-amber-700">{coverageLabel(today.coverage)}؛ آمار ممکن است کامل نباشد</p>
            ) : null}
          </div>
          <strong className="text-2xl font-black tabular-nums text-violet-800">{today.views === null ? "—" : faNumber(today.views)}</strong>
        </section>

        <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric icon={Eye} label="بازدید معتبر" value={faNumber(summary.validViews)} />
          <Metric icon={Users} label="بازدیدکننده یکتا" value={faNumber(summary.uniqueVisitors)} />
          <Metric icon={BarChart3} label="نشست‌ها" value={faNumber(summary.sessions)} />
          <Metric icon={MousePointerClick} label="کلیک خروجی" value={faNumber(summary.outboundClicks)} />
        </section>

        <section className="mt-5 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-slate-950">روند روزانه</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">ارتفاع ستون بر اساس بازدید معتبر همان روز است.</p>
            </div>
            <span className="text-xs font-black text-slate-400">{days.effective.toLocaleString("fa-IR")} روز</span>
          </div>
          <div className="mt-5 overflow-x-auto pb-2">
            <div className="flex h-48 items-end gap-1" style={{ minWidth: Math.max(640, report.series.length * 11) }}>
              {report.series.map((item) => {
                const views = item.validViews ?? 0;
                const height = item.validViews == null ? 4 : Math.max(4, Math.round((views / maxViews) * 176));
                return (
                  <div key={item.day} className="group relative flex h-full min-w-[8px] flex-1 items-end" title={`${item.day}: ${views.toLocaleString("fa-IR")} بازدید`}>
                    <div className={`w-full rounded-t-sm ${item.validViews == null ? "bg-slate-200" : "bg-violet-500 group-hover:bg-violet-700"}`} style={{ height }} />
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {access.advancedAnalytics ? (
          <>
            <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Metric icon={Sparkles} label="CTR کارت محصول" value={percent(summary.cardCtr)} />
              <Metric icon={MousePointerClick} label="نرخ کلیک خروجی نشست" value={percent(summary.sessionOutboundRate)} />
              <Metric icon={Users} label="دنبال‌کننده فعال" value={faNumber(Number(summary.active.follow ?? 0))} />
              <Metric icon={ChartNoAxesCombined} label="رشد بازدید" value={summary.growth.percent == null ? "—" : `${summary.growth.percent.toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪`} />
            </section>

            <section className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
              <div className="rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
                <h2 className="font-black text-slate-950">تعامل و علاقه</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <SmallStat label="ذخیره فعال" value={Number(summary.active.save ?? 0)} />
                  <SmallStat label="حمایت فعال" value={Number(summary.active.support ?? 0)} />
                  <SmallStat label="رأی فعال" value={Number(summary.active.vote ?? 0)} />
                  <SmallStat label="واکنش‌ها" value={Number(summary.active.reaction ?? 0)} />
                  <SmallStat label="اشتراک موفق" value={summary.shares.successful} />
                  <SmallStat label="گفت‌وگوی منتشرشده" value={summary.discussions.published} />
                </div>
              </div>

              <div className="rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
                <h2 className="font-black text-slate-950">کیفیت داده</h2>
                <dl className="mt-4 space-y-3 text-xs font-bold">
                  <Row label="رویدادها" value={coverageLabel(metadata.coverage)} />
                  <Row label="مقایسه دوره قبل" value={comparisonAvailable ? coverageLabel(metadata.comparisonCoverage) : "خارج از تاریخچه پلن"} />
                  <Row label="تعامل‌ها" value={coverageLabel(metadata.interactionCoverage)} />
                  <Row label="وضعیت جمع‌آوری" value={collectionHealth} />
                </dl>
              </div>
            </section>

            {access.trafficSources ? (
              <section className="mt-5 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-black text-slate-950">منابع ورودی</h2>
                    <p className="mt-1 text-xs font-bold text-slate-500">Attribution بر اساس اولین بازدید معتبر هر Session در این بازه.</p>
                  </div>
                  <Sparkles className="h-5 w-5 text-violet-700" />
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-right text-xs">
                    <thead className="text-slate-400"><tr><th className="pb-3">منبع</th><th className="pb-3">نشست</th><th className="pb-3">سهم</th><th className="pb-3">بازدید</th><th className="pb-3">کلیک خروجی</th></tr></thead>
                    <tbody>
                      {sources.length ? sources.map((source) => (
                        <tr key={source.channel} className="border-t border-slate-100 text-slate-700">
                          <td className="py-3 font-black">{sourceLabels[source.channel] ?? source.channel}</td>
                          <td className="py-3 font-bold">{faNumber(source.sessions)}</td>
                          <td className="py-3 font-bold">{percent(source.sessionShare)}</td>
                          <td className="py-3 font-bold">{faNumber(source.views)}</td>
                          <td className="py-3 font-bold">{faNumber(source.outboundClicks)}</td>
                        </tr>
                      )) : <tr><td colSpan={5} className="py-8 text-center font-bold text-slate-400">برای این بازه منبع ورودی ثبت نشده است.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </>
        ) : (
          <section className="mt-5 rounded-[28px] border border-violet-200 bg-gradient-to-l from-violet-50 to-white p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><LockKeyhole className="h-5 w-5" /></span>
              <div>
                <h2 className="font-black text-slate-950">تحلیل پیشرفته با رواج پلاس</h2>
                <p className="mt-2 text-xs font-bold leading-7 text-slate-600">تاریخچه تا ۳۶۵ روز، نرخ‌های تبدیل، رشد دوره‌ای، منابع ورودی و خروجی CSV در رواج پلاس فعال می‌شوند. مقایسهٔ دوره قبل فقط وقتی محاسبه می‌شود که هر دو دوره داخل history پلن باشند. آمار پایه و ۳۰ روز اخیر همچنان در پلن رایگان قابل مشاهده است.</p>
                <Link href="/me/revenue?view=pro" className="mt-3 inline-flex rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-black text-white no-underline">مشاهده رواج پلاس</Link>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Metric({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return <article className="rounded-[24px] border border-violet-100 bg-white p-4"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-4 w-4" /></span><p className="mt-4 text-[11px] font-black text-slate-400">{label}</p><p className="mt-1 text-xl font-black text-slate-950">{value}</p></article>;
}

function SmallStat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl bg-slate-50 p-3"><p className="text-[11px] font-black text-slate-400">{label}</p><p className="mt-1 text-lg font-black text-slate-900">{value.toLocaleString("fa-IR")}</p></div>;
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5"><dt className="text-slate-500">{label}</dt><dd className="font-black text-slate-800">{value}</dd></div>;
}
