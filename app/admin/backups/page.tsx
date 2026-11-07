import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isBackupOwner, canOperateBackups } from "@/lib/admin/backup-access";

export const dynamic = "force-dynamic";

export default async function BackupAdminPage() {
  const session = await getAdminSession();
  if (!isBackupOwner(session)) redirect("/403");

  const mfaReady = canOperateBackups(session);
  return (
    <section dir="rtl" className="space-y-6">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-bold text-violet-700">مدیریت اختصاصی زیرساخت</p>
        <h1 className="mt-2 text-2xl font-black text-slate-950">پشتیبان‌گیری و بازیابی داده‌ها</h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
          این بخش فقط برای مالک تأییدشده فعال است. بکاپ معتبر باید به‌صورت رمزگذاری‌شده در
          فضای ذخیره‌سازی مستقل نگهداری شود و روی دیتابیس جداگانه با آزمون Restore تأیید شود.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-black text-slate-900">احراز هویت دومرحله‌ای</h2>
          <p className="mt-2 text-sm text-slate-600">
            {mfaReady ? "برای این حساب فعال است." : "غیرفعال است؛ قبل از فعال‌شدن عملیات پشتیبان‌گیری باید MFA روشن شود."}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-black text-amber-950">وضعیت سرویس بکاپ</h2>
          <p className="mt-2 text-sm leading-7 text-amber-900">
            در انتظار اتصال Worker مستقل، فضای ذخیره‌سازی امن و آزمون بازیابی؛
            هنوز بکاپ واقعی تأیید نشده است.
          </p>
        </div>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-black text-slate-900">عملیات حساس</h2>
        <p className="mt-2 text-sm leading-7 text-slate-600">
          گزینه‌های ساخت بکاپ، دریافت نسخه و بازیابی تنها بعد از استقرار Worker امن
          و ثبت شواهد Restore فعال می‌شوند. بازیابی روی دیتابیس اصلی به‌صورت خودکار
          از طریق مرورگر مجاز نخواهد بود.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button disabled className="cursor-not-allowed rounded-xl bg-slate-200 px-5 py-3 text-sm font-bold text-slate-500">ساخت بکاپ (در انتظار اتصال سرویس)</button>
          <button disabled className="cursor-not-allowed rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-400">آزمون بازیابی (در انتظار Worker)</button>
        </div>
      </div>
    </section>
  );
}
