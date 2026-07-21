import Link from "next/link";
import { ChevronLeft, Home } from "lucide-react";

type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function EntityBreadcrumb({
  items,
  className = "",
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="مسیر راهنمای صفحه"
      className={`overflow-hidden rounded-2xl border border-violet-100/90 bg-white/85 px-3 py-2.5 shadow-[0_10px_30px_rgba(76,29,149,0.045)] backdrop-blur ${className}`}
      dir="rtl"
    >
      <ol className="flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap text-[11px] font-black text-slate-500 [scrollbar-width:none] sm:gap-1.5 sm:text-xs [&::-webkit-scrollbar]:hidden">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          const content = (
            <>
              {index === 0 ? <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
              <span className={isCurrent ? "max-w-[58vw] truncate sm:max-w-md lg:max-w-xl" : undefined}>{item.label}</span>
            </>
          );

          return (
            <li key={`${item.href ?? "current"}-${index}`} className="flex min-w-0 items-center gap-1 sm:gap-1.5">
              {index > 0 ? <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" /> : null}
              {!isCurrent && item.href ? (
                <Link
                  href={item.href}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-1.5 transition hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-1"
                >
                  {content}
                </Link>
              ) : (
                <span
                  aria-current={isCurrent ? "page" : undefined}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-xl bg-violet-50 px-2.5 py-1.5 text-slate-700 ring-1 ring-violet-100"
                  title={item.label}
                >
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
