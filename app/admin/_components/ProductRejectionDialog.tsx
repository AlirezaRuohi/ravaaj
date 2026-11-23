"use client";

import { Ban, ShieldAlert } from "lucide-react";
import { MAX_PRODUCT_REJECTION_REASON_LENGTH, MIN_PRODUCT_REJECTION_REASON_LENGTH } from "@/lib/products/rejection-policy";

type Props = {
  product: { title: string } | null;
  reason: string;
  submitting: boolean;
  onReasonChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

export function ProductRejectionDialog({ product, reason, submitting, onReasonChange, onClose, onSubmit }: Props) {
  if (!product) return null;
  const valid = reason.trim().length >= MIN_PRODUCT_REJECTION_REASON_LENGTH && reason.trim().length <= MAX_PRODUCT_REJECTION_REASON_LENGTH;
  return (
    <div className="fixed inset-0 z-[99] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="presentation" onMouseDown={() => { if (!submitting) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="product-reject-title"
        className="w-full max-w-lg overflow-hidden rounded-[1.75rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(15,23,42,.25)]"
        dir="rtl" onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === "Escape" && !submitting) onClose(); }}>
        <header className="flex items-start gap-3 border-b border-rose-100 bg-rose-50/75 p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-rose-700 ring-1 ring-rose-100">
            <ShieldAlert size={21} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-black text-slate-950" id="product-reject-title">رد نهایی محصول</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-600">محصول «{product.title}» رد می‌شود و از انتشار خارج خواهد شد.</p>
          </div>
        </header>
        <form className="p-5" onSubmit={(event) => { event.preventDefault(); if (valid && !submitting) onSubmit(); }}>
          <label htmlFor="product-rejection-reason" className="mb-2 block text-sm font-black text-slate-800">
            دلیل رد برای صاحب محصول <span className="text-rose-600">*</span>
          </label>
          <textarea id="product-rejection-reason" value={reason} onChange={(event) => onReasonChange(event.target.value)}
            minLength={MIN_PRODUCT_REJECTION_REASON_LENGTH} maxLength={MAX_PRODUCT_REJECTION_REASON_LENGTH}
            rows={5} autoFocus required disabled={submitting}
            placeholder="به‌صورت مشخص و محترمانه توضیح بده چرا محصول شرایط معرفی در رواج را ندارد."
            className="w-full resize-y rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-8 text-slate-800 outline-none transition focus:border-rose-400 focus:ring-4 focus:ring-rose-50" />
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
            <span>این دلیل برای صاحب محصول نمایش داده می‌شود.</span>
            <span dir="ltr">{reason.trim().length} / {MAX_PRODUCT_REJECTION_REASON_LENGTH}</span>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-100 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800">
            <ShieldAlert className="mt-0.5 shrink-0" size={17} aria-hidden="true" />
            پس از رد، صاحب محصول دیگر نمی‌تواند اطلاعات آن را ویرایش یا دوباره ارسال کند و فقط امکان مشاهده دلیل و حذف محصول را خواهد داشت.
          </div>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" disabled={submitting} onClick={onClose}
              className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">انصراف</button>
            <button type="submit" disabled={!valid || submitting}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-black text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50">
              <Ban size={17} aria-hidden="true" /> {submitting ? "در حال ثبت..." : "رد محصول و قفل ویرایش"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
