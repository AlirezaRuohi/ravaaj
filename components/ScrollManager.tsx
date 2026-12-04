"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type RavajWindow = Window & {
  __ravajSkipScrollPop?: boolean;
  __ravajSmoothScrollTo?: (top: number, options?: { immediate?: boolean }) => void;
};

function isAdminPath(): boolean {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
}

function scrollPageTo(top: number, immediate = false) {
  const ravajWindow = window as RavajWindow;
  if (ravajWindow.__ravajSmoothScrollTo) {
    ravajWindow.__ravajSmoothScrollTo(top, { immediate });
    return;
  }

  window.scrollTo({ top, left: 0, behavior: immediate ? "instant" : "smooth" });
}

export default function ScrollManager() {
  const pathname = usePathname();
  const first = useRef(true);
  const popped = useRef(false);
  const positions = useRef(new Map<string, number>());
  const currentKey = useRef("");

  useEffect(() => {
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
      const ravajWindow = window as RavajWindow;
      const key = window.location.pathname + window.location.search;
      if (ravajWindow.__ravajSkipScrollPop) {
        ravajWindow.__ravajSkipScrollPop = false;
        currentKey.current = key;
        return;
      }

      popped.current = true;
      window.setTimeout(() => { popped.current = false; }, 250);
      currentKey.current = key;
      if (isAdminPath()) return;
      const y = positions.current.get(key) ?? 0;
      requestAnimationFrame(() => scrollPageTo(y, true));
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPop);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const key = window.location.pathname + window.location.search;
    if (first.current) {
      first.current = false;
      currentKey.current = key;
      return;
    }
    if (popped.current) {
      popped.current = false;
      return;
    }
    currentKey.current = key;
    if (isAdminPath()) return;
    scrollPageTo(0, pathname === "/");
  }, [pathname]);

  return null;
}
