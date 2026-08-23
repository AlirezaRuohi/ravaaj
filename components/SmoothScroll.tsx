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

  // `scrollTop` uses the element's computed scroll behavior. Temporarily
  // override the global `html { scroll-behavior: smooth }` rule so history and
  // route restoration are guaranteed to complete synchronously.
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

    // Previous releases intercepted every wheel event and replayed scrolling
    // through a main-thread RAF loop. Native scrolling is compositor-backed,
    // keeps trackpad/touch momentum intact, and avoids the landing-page jank
    // that became visible around paint-heavy sections.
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
