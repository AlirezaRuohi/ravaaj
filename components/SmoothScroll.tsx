"use client";

import { useEffect } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const LEGACY_ACTIVE_CLASS = "ravaj-smooth-scroll-active";

type SmoothScrollOptions = {
  immediate?: boolean;
};

type RavajWindow = Window & {
  __ravajSmoothScrollTo?: (top: number, options?: SmoothScrollOptions) => void;
};

function writeScrollPosition(top: number) {
  const root = document.documentElement;
  const previousInlineScrollBehavior = root.style.scrollBehavior;

  // Keep history and route restoration synchronous even when the page uses
  // CSS smooth scrolling for user-initiated anchor navigation.
  root.style.scrollBehavior = "auto";
  try {
    const scrollingElement = document.scrollingElement;
    if (scrollingElement) {
      scrollingElement.scrollTop = top;
      return;
    }

    root.scrollTop = top;
  } finally {
    root.style.scrollBehavior = previousInlineScrollBehavior;
  }
}

export default function SmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const motionPreference = window.matchMedia(REDUCED_MOTION_QUERY);
    const ravajWindow = window as RavajWindow;

    // User scrolling stays native and compositor-backed. The bridge is only
    // used by route and history restoration code.
    root.classList.remove(LEGACY_ACTIVE_CLASS);

    ravajWindow.__ravajSmoothScrollTo = (
      top: number,
      options: SmoothScrollOptions = {},
    ) => {
      if (options.immediate || motionPreference.matches) {
        writeScrollPosition(top);
        return;
      }

      window.scrollTo({ top, left: 0, behavior: "smooth" });
    };

    return () => {
      root.classList.remove(LEGACY_ACTIVE_CLASS);
      delete ravajWindow.__ravajSmoothScrollTo;
    };
  }, []);

  return null;
}
