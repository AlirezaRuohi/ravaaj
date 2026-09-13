import Link from "next/link";
import { FolderTree } from "lucide-react";
import { EntityListClient } from "../_components/EntityListClient";

export default function Page() {
  return (
    <div className="space-y-4">
      <Link
        href="/admin/tags/categories"
        className="flex items-center justify-between gap-4 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-800 no-underline transition hover:border-violet-300 hover:bg-violet-100"
      >
        <span className="flex items-center gap-2">
          <FolderTree className="h-5 w-5" />
          مدیریت دسته‌بندی محصولات، نیازها، ایده‌ها و همراهی‌ها
        </span>
        <span className="text-xs text-violet-600">باز کردن مدیریت دسته‌بندی ←</span>
      </Link>
      <EntityListClient slug="tags" />
    </div>
  );
}
