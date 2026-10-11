"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Clock3, X } from "lucide-react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export default function SessionExpiryToast() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname !== "/") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("session") !== "expired") return;
    url.searchParams.delete("session");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    return scheduleEffectTask(() => setVisible(true));
  }, [pathname]);

  useEffect(() => {
    if (!visible) return;
    const timeout = window.setTimeout(() => setVisible(false), 8500);
    return () => window.clearTimeout(timeout);
  }, [visible]);

  if (!visible) return null;

  return (
    <div dir="rtl" role="status" aria-live="polite" aria-atomic="true" className="fixed inset-x-3 top-[76px] z-[10050] mx-auto flex w-[calc(100vw-1.5rem)] max-w-[450px] items-start gap-3 rounded-[20px] border border-violet-200 bg-white px-4 py-3.5 text-right shadow-[0_20px_60px_rgba(31,17,77,0.20)] sm:inset-x-auto sm:right-6 sm:top-24 sm:mx-0">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><Clock3 className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black text-slate-950">مدت ورود به حسابت تمام شده</p>
        <p className="mt-1 text-xs font-medium leading-6 text-slate-600">برای ادامه، دوباره وارد حساب رواج شو.</p>
        <Link href="/auth?next=%2Fme" className="mt-2 inline-flex min-h-9 items-center rounded-xl bg-violet-700 px-3 text-xs font-black text-white transition hover:bg-violet-800">ورود دوباره</Link>
      </div>
      <button type="button" aria-label="بستن پیام" onClick={() => setVisible(false)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-violet-50 hover:text-violet-700"><X className="h-4 w-4" /></button>
    </div>
  );
}
