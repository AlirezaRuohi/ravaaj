import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getProductSubmissionFunnel } from "@/lib/product-analytics/submission-funnel";

const countFormatter = new Intl.NumberFormat("fa-IR");
const percentFormatter = new Intl.NumberFormat("fa-IR", { style: "percent", maximumFractionDigits: 1 });
const panel = "mx-4 mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 sm:mx-6 sm:p-5 lg:mx-8 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

export default async function ProductSubmissionFunnelPanel() {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "view.analytics.products") || !hasPermission(admin, "products.view")) {
    return null;
  }
  const report = await getProductSubmissionFunnel().catch(() => null);

  return (
    <section aria-label="قیف ثبت محصول" dir="rtl" className={panel}>
      <h2 className="text-base font-bold sm:text-lg">قیف ثبت محصول</h2>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">۳۰ روز اخیر؛ اندازه‌گیری از زمان فعال شدن ثبت رویدادها آغاز می‌شود.</p>
      {!report ? (
        <p role="status" className="mt-3 text-sm">دریافت گزارش فعلاً ممکن نیست. صفحه را دوباره بارگذاری کنید.</p>
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-3">
          <div>
            <h3 className="text-sm font-bold">ورود به مراحل فرم</h3>
            {!report.hasSessionData ? (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">هنوز رویدادی برای این بازه ثبت نشده است.</p>
            ) : (
              <ol className="mt-2 grid gap-2 text-xs">
                {report.steps.map(({ label, count }) => (
                  <li key={label} className="flex items-center justify-between gap-2"><span>{label}</span><strong>{countFormatter.format(count)}</strong></li>
                ))}
              </ol>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold">اقدام‌ها و موانع اعتبارسنجی</h3>
            {report.hasSessionData && (
              <dl className="mt-2 grid gap-2 text-xs">
                {report.events.map(({ key, label, count }) => (
                  <div key={key} className="flex items-center justify-between gap-2"><dt>{label}</dt><dd className="font-bold">{countFormatter.format(count)}</dd></div>
                ))}
              </dl>
            )}
            {report.blockers.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-1.5 text-xs" aria-label="پرتکرارترین موانع">
                {report.blockers.map(({ key, label, count }) => (
                  <li key={key} className="rounded-full border border-slate-200 px-2 py-1 dark:border-slate-700">{label}: {countFormatter.format(count)}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">مانعی در این بازه ثبت نشده است.</p>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold">تبدیل پیش‌نویس به ارسال در ۷ روز</h3>
            <p className="mt-2 text-lg font-bold">{report.conversion === null ? "داده کافی نیست" : percentFormatter.format(report.conversion)}</p>
            {report.conversion !== null && (
              <p className="mt-1 text-xs">{countFormatter.format(report.submittedInSevenDays)} ارسال از {countFormatter.format(report.matureDrafts)} پیش‌نویس</p>
            )}
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">فقط پیش‌نویس‌هایی که دست‌کم ۷ روز از نخستین ذخیره‌شان گذشته، شمرده می‌شوند.</p>
          </div>
          <p className="text-xs text-slate-600 lg:col-span-3 dark:text-slate-300">شمارش مراحل و موانع بر اساس نشست‌های یکتای فرم است، نه تعداد افراد.</p>
        </div>
      )}
    </section>
  );
}
