import { ChevronDown } from "lucide-react";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { SEARCH_GAP_SOURCE } from "@/lib/search/discovery-telemetry";

const countFormatter = new Intl.NumberFormat("fa-IR");

export default async function SearchGapReport() {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "products.view") || !hasPermission(admin, "view.analytics.products")) return null;

  const rows = await prisma.$queryRaw<Array<{ term: string; dimension: string; directory: bigint; global: bigint; total: bigint }>>`
    SELECT metadata->>'term' AS term, metadata->>'dimension' AS dimension,
           count(*) FILTER (WHERE metadata->>'surface' = 'directory') AS directory,
           count(*) FILTER (WHERE metadata->>'surface' = 'global') AS global,
           count(*) AS total
    FROM analytics_events
    WHERE source = ${SEARCH_GAP_SOURCE}
      AND "eventType" = 'search_empty'
      AND "createdAt" >= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') - interval '30 days'
      AND metadata->>'term' IS NOT NULL
    GROUP BY metadata->>'term', metadata->>'dimension'
    HAVING count(*) >= 2
    ORDER BY total DESC, term ASC
    LIMIT 20
  `.catch(() => null);

  return (
    <details dir="rtl" className="group admin-card mx-auto max-w-[1280px]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-black marker:content-none [&::-webkit-details-marker]:hidden">
        جست‌وجوهای بدون نتیجه
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 p-4 text-slate-700 dark:border-slate-700 dark:text-slate-100">
        <p className="text-xs">عبارت‌ها و دسته‌هایی که در ۳۰ روز اخیر دست‌کم دو بار بدون نتیجه بوده‌اند.</p>
        {!rows?.length ? (
          <p role="status" className="mt-3 text-sm">{rows ? "هنوز جست‌وجوی بدون نتیجهٔ پرتکراری ثبت نشده است." : "گزارش فعلاً در دسترس نیست."}</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th scope="col" className="p-2">عبارت یا دسته</th>
                  <th scope="col" className="p-2">فهرست محصولات</th>
                  <th scope="col" className="p-2">جست‌وجوی سراسری</th>
                  <th scope="col" className="p-2">مجموع</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ term, dimension, directory, global, total }) => (
                  <tr key={`${dimension}:${term}`} className="border-b border-slate-100 dark:border-slate-800">
                    <th scope="row" dir="auto" className="p-2 text-start font-semibold">{term}{dimension === "category" && <span className="me-2 text-xs font-normal text-slate-500"> · دسته</span>}</th>
                    <td className="p-2">{countFormatter.format(directory)}</td>
                    <td className="p-2">{countFormatter.format(global)}</td>
                    <td className="p-2 font-semibold">{countFormatter.format(total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </details>
  );
}
