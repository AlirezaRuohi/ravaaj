"use client";

import { Button } from "./AdminPrimitives";

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
  disabled = false,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  const pageCount = Math.max(1, Math.ceil(Math.max(0, total) / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  if (total <= 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-100">
      <span className="text-xs font-black text-slate-500">
        صفحه {safePage.toLocaleString("fa-IR")} از {pageCount.toLocaleString("fa-IR")} — نمایش حداکثر {pageSize.toLocaleString("fa-IR")} از {total.toLocaleString("fa-IR")}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={disabled || safePage <= 1} onClick={() => onPageChange(safePage - 1)}>قبلی</Button>
        <Button variant="secondary" disabled={disabled || safePage >= pageCount} onClick={() => onPageChange(safePage + 1)}>بعدی</Button>
      </div>
    </div>
  );
}
