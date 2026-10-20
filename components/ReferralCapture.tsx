"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

// اگر بازدیدکننده با لینکِ دعوت (`?ref=CODE`) وارد شود، کد را در کوکی نگه می‌دارد
// تا هنگام ثبت‌نام (verify-otp) به دعوت‌کننده نسبت داده شود. سپس پارامتر را از URL پاک می‌کند.
export default function ReferralCapture() {
  const searchParams = useSearchParams();
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = searchParams.get("ref");
      if (!ref) return;
      const clean = ref.trim().toUpperCase().slice(0, 16);
      if (!clean) return;
      document.cookie = `ravaj_ref=${encodeURIComponent(clean)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
      void fetch("/api/referrals/visit", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean }),
        keepalive: true,
      }).catch(() => undefined);
      params.delete("ref");
      const qs = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash);
    } catch {
      // بی‌خطر
    }
  }, [searchParams]);

  return null;
}
