import { Loader2, WalletCards } from "lucide-react";

export default function GatewayLoading() {
  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-4 py-8">
      <section className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-7 text-center shadow-xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-50 text-violet-700">
          <WalletCards className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-lg font-black text-slate-900">در حال آماده‌سازی پرداخت</h1>
        <p className="mt-2 text-xs font-bold leading-6 text-slate-500">اطلاعات همراهی و درگاه‌های فعال در حال دریافت است.</p>
        <Loader2 className="mx-auto mt-5 h-6 w-6 animate-spin text-violet-700" aria-label="در حال بارگذاری" />
      </section>
    </main>
  );
}
