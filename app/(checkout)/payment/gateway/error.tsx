"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GatewayError({ reset }: { reset: () => void }) {
  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-4 py-8">
      <section className="w-full max-w-md rounded-3xl border border-rose-100 bg-white p-7 text-center shadow-xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-lg font-black text-slate-900">صفحه پرداخت بارگذاری نشد</h1>
        <p className="mt-2 text-xs font-bold leading-6 text-slate-500">اتصال یا بارگذاری صفحه با مشکل روبه‌رو شد. دوباره تلاش کن؛ اطلاعات پرداخت از نشانی فعلی حفظ می‌شود.</p>
        <button type="button" onClick={reset} className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800">
          <RotateCcw className="h-4 w-4" />
          تلاش دوباره
        </button>
      </section>
    </main>
  );
}
