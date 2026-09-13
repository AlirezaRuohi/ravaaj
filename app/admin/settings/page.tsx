import Link from "next/link";
import { Tags } from "lucide-react";
import { EntityListClient } from "../_components/EntityListClient";

export default function Page() {
  return (
    <div className="space-y-5">
      <Link
        href="/admin/settings/categories"
        className="group flex items-center justify-between gap-4 rounded-[24px] border border-violet-100 bg-white p-5 text-right no-underline shadow-[0_16px_45px_rgba(76,29,149,.05)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_20px_55px_rgba(76,29,149,.09)]"
      >
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
            <Tags className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <strong className="block text-base font-black text-slate-900">مدیریت دسته‌بندی محتوا</strong>
            <small className="mt-1 block text-xs font-semibold leading-6 text-slate-500">دسته‌های محصولات، نیازها و همراهی‌ها را از یک محل مدیریت کن.</small>
          </span>
        </div>
        <span className="shrink-0 text-sm font-black text-violet-700 transition group-hover:-translate-x-1">مدیریت ←</span>
      </Link>
      <EntityListClient slug="settings" />
    </div>
  );
}
