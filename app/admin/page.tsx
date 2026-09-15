import Link from "next/link";
import { BookOpenText, ChevronLeft } from "lucide-react";
import { DashboardClient } from "./_components/DashboardClient";

export default function AdminDashboardPage() {
  return (
    <>
      <Link
        href="/admin/blog"
        className="mb-4 flex items-center gap-3 rounded-2xl border border-violet-100 bg-gradient-to-l from-violet-50 to-white p-4 shadow-[0_10px_28px_rgba(109,40,217,0.06)] transition hover:border-violet-200 hover:shadow-[0_14px_34px_rgba(109,40,217,0.10)]"
      >
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-700 text-white">
          <BookOpenText className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-slate-950">مدیریت مقالات مجله</span>
          <span className="mt-1 block text-xs font-bold text-slate-500">ساخت، ویرایش، پیش‌نویس، انتشار و تنظیمات SEO مقاله‌ها</span>
        </span>
        <ChevronLeft className="h-5 w-5 shrink-0 text-violet-500" />
      </Link>
      <DashboardClient />
    </>
  );
}
