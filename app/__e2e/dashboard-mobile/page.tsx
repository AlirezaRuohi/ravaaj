import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ResilientImage } from "@/components/media/ResilientImage";

export const dynamic = "force-dynamic";

export default function DashboardMobileFixturePage() {
  const fixtureEnabled =
    process.env.NODE_ENV !== "production" &&
    (process.env.DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED === "true" || process.env.CI === "true");
  if (!fixtureEnabled) {
    notFound();
  }

  return (
    <DashboardShell>
      <section className="dashboard-card p-4 sm:p-6" data-testid="mobile-dashboard-fixture">
        <p className="text-xs font-black text-violet-700">fixture · phase 7</p>
        <h1 className="mt-2 break-words text-2xl font-black text-slate-950">
          هویت آزمایشی با نام بسیار طولانی برای بررسی شکست متن و نمایش در عرض‌های کوچک
        </h1>
        <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
          این صفحه فقط در اجرای E2E فعال است و برای بررسی رفتار پوسته موبایل استفاده می‌شود.
        </p>
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-violet-100 bg-white p-3">
          <ResilientImage
            src="/__e2e/missing-phase7-image.png"
            alt="تصویر خراب آزمایشی"
            className="h-12 w-12 rounded-xl object-cover"
            reportFailure={false}
            fallback={
              <span data-testid="broken-image-fallback" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-violet-50 text-xs font-black text-violet-700">
                بدون تصویر
              </span>
            }
          />
          <p className="min-w-0 break-words text-xs font-bold leading-6 text-slate-500">
            تصویر خراب نباید عرض صفحه یا جریان محتوا را بشکند.
          </p>
        </div>

        <form className="mt-6 space-y-4">
          <label className="block text-xs font-black text-slate-600">
            نام محصول
            <input
              data-testid="mobile-input"
              className="mt-2 h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-xs font-bold"
              defaultValue="نمونه محصول"
            />
          </label>
          <label className="block text-xs font-black text-slate-600">
            نوع
            <select className="mt-2 h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-xs font-bold" defaultValue="product">
              <option value="product">محصول</option>
              <option value="service">خدمت</option>
            </select>
          </label>
          <label className="block text-xs font-black text-slate-600">
            توضیح
            <textarea
              className="mt-2 min-h-28 w-full rounded-2xl border border-violet-100 bg-white p-3 text-xs font-bold"
              defaultValue="متن آزمایشی برای بررسی اندازه فونت ورودی و رفتار چندخطی در موبایل."
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-h-36 rounded-2xl border border-violet-100 bg-violet-50 p-4">
              کارت آزمایشی اول
            </div>
            <div className="min-h-36 rounded-2xl border border-violet-100 bg-violet-50 p-4">
              کارت آزمایشی دوم
            </div>
          </div>

          <button
            data-testid="fixture-last-action"
            type="button"
            className="h-12 w-full rounded-2xl bg-violet-700 px-5 text-sm font-black text-white sm:w-auto"
          >
            اقدام نهایی
          </button>
        </form>
      </section>
    </DashboardShell>
  );
}
