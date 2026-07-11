"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * مسیر قدیمی برای سازگاری نگه داشته شده است؛ منبع واحد صفحه نیازها /needs است.
 */
export default function KashYekiMisakhtPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/needs");
  }, [router]);

  return (
    <main className="grid min-h-[50vh] place-items-center bg-[#faf9ff]" dir="rtl">
      <div className="rounded-3xl border border-violet-100 bg-white px-6 py-5 text-sm font-black text-violet-700 shadow-sm">
        در حال انتقال به فهرست نیازها…
      </div>
    </main>
  );
}
