import Link from "next/link";
import { Grid3X3 } from "lucide-react";
import type { SearchCategory } from "@/lib/search-types";
import { numberFa } from "./config";
import type { ContentTypeItem } from "./types";

export function CategoryPill({
  category,
  active,
  href,
  onNavigate,
}: {
  category: SearchCategory;
  active: boolean;
  href: string;
  onNavigate?: () => void;
}) {
  const Icon = category.icon ?? Grid3X3;
  return (
    <Link
      href={href}
      scroll={false}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={[
        "group inline-flex min-h-[54px] min-w-[118px] cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-black transition-all duration-300 ease-out hover:scale-[1.03] active:scale-[0.97] min-[420px]:min-w-[126px] sm:min-h-[48px] sm:min-w-[102px] sm:px-4 sm:py-2.5 sm:text-xs",
        active
          ? "border-violet-700 bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 text-white shadow-[0_18px_35px_rgba(109,40,217,0.24)]"
          : "border-white/80 bg-white/90 text-slate-600 shadow-[0_10px_25px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95),0_18px_38px_rgba(109,40,217,0.13)]",
      ].join(" ")}
    >
      <Icon className="h-[22px] w-[22px] transform-gpu transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-110 sm:h-5 sm:w-5" />
      {category.label}
    </Link>
  );
}

export function ContentTypePill({
  item,
  active,
  href,
  count,
  onNavigate,
}: {
  item: ContentTypeItem;
  active: boolean;
  href: string;
  count: number;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={href}
      scroll={false}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={[
        "group inline-flex min-h-[56px] min-w-[132px] cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-black transition-all duration-300 ease-out hover:scale-[1.03] active:scale-[0.97] min-[420px]:min-w-[142px] sm:min-h-[48px] sm:min-w-[118px] sm:px-4 sm:py-2.5 sm:text-xs",
        active
          ? "border-violet-700 bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 text-white shadow-[0_18px_35px_rgba(109,40,217,0.24)]"
          : "border-white/80 bg-white/90 text-slate-600 shadow-[0_10px_25px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95),0_18px_38px_rgba(109,40,217,0.13)]",
      ].join(" ")}
    >
      <Icon className="h-[22px] w-[22px] transform-gpu transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-110 sm:h-5 sm:w-5" />
      <span>{item.label}</span>
      <span
        className={
          active
            ? "rounded-full bg-white/20 px-2.5 py-1 text-xs sm:px-2 sm:py-0.5 sm:text-[11px]"
            : "rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-400 sm:px-2 sm:py-0.5 sm:text-[11px]"
        }
      >
        {numberFa.format(count)}
      </span>
    </Link>
  );
}