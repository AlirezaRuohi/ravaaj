"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * مدیریتِ اسکرولِ سراسری:
 *  • ناوبریِ رو به جلو (باز شدنِ هر صفحهٔ جدید + هر view جدیدِ داشبورد) → اسکرول به بالای صفحه.
 *  • back/forwardِ مرورگر → بازگرداندنِ کاربر به همان موقعیتی که بود.
 *
 * تشخیصِ push از pop:
 *  • ناوبریِ Next (Link/router.push) → فقط pathname/search عوض می‌شود، popstate نمی‌دهد ⇒ forward.
 *  • back/forwardِ واقعی → رویدادِ popstate ⇒ بازگردانیِ موقعیتِ ذخیره‌شده.
 *  • تغییرِ viewِ داشبورد یک popstate «مصنوعی» می‌فرستد؛ با فلگِ window.__ravajSkipScrollPop رد می‌شود
 *    (خودِ goToDashboardView به بالا اسکرول می‌کند).
 *  • مسیرهای /admin دست‌نخورده می‌مانند (رفتارِ پیش‌فرضِ مرورگر).
 */
function isAdminPath(): boolean {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
}

export default function ScrollManager() {
  const pathname = usePathname();
  const first = useRef(true);
  const popped = useRef(false);
  const positions = useRef(new Map<string, number>());
  const currentKey = useRef("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    currentKey.current = window.location.pathname + window.location.search;

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        positions.current.set(currentKey.current, window.scrollY);
      });
    };

    const onPop = () => {
      const w = window as unknown as { __ravajSkipScrollPop?: boolean };
      const key = window.location.pathname + window.location.search;
      // popstateِ مصنوعیِ تغییرِ viewِ داشبورد → رد کن (goToDashboardView خودش به بالا می‌برد)
      if (w.__ravajSkipScrollPop) {
        w.__ravajSkipScrollPop = false;
        currentKey.current = key;
        return;
      }
      // back/forwardِ واقعی
      popped.current = true;
      window.setTimeout(() => { popped.current = false; }, 250);
      currentKey.current = key;
      if (isAdminPath()) return; // ادمین: به مرورگر بسپار
      const y = positions.current.get(key) ?? 0;
      requestAnimationFrame(() => window.scrollTo(0, y));
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPop);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // تغییرِ pathname (باز شدنِ صفحهٔ جدید). تغییرِ فقط-search (فیلترهای جست‌وجو، viewهای داشبورد) اینجا فعال نمی‌شود.
  useEffect(() => {
    const key = typeof window !== "undefined" ? window.location.pathname + window.location.search : "";
    if (first.current) {
      first.current = false;
      currentKey.current = key;
      return;
    }
    if (popped.current) { popped.current = false; return; } // back/forward را popstate رسیدگی کرد
    currentKey.current = key;
    if (isAdminPath()) return;
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
