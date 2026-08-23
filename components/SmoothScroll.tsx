"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const MAX_WHEEL_DELTA = 460;
const WHEEL_MULTIPLIER = 1.04;
const COARSE_WHEEL_MIN_DELTA = 40;
const NATIVE_SCROLL_SELECTOR =
  "[data-native-scroll], [data-lenis-prevent], dialog, [role='dialog'], textarea, select, input[type='number'], input[type='range']";

type SmoothScrollOptions = {
  immediate?: boolean;
};

type RavajWindow = Window & {
  __ravajSmoothScrollTo?: (top: number, options?: SmoothScrollOptions) => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizedWheelDelta(event: WheelEvent) {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE
    ? 18
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
      ? window.innerHeight
      : 1;

  return clamp(event.deltaY * unit * WHEEL_MULTIPLIER, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA);
}

function isCoarseWheel(event: WheelEvent) {
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true;

  // High-resolution trackpads emit small and often fractional deltas. Keep
  // those native so the browser can preserve momentum and compositor scrolling.
  return Math.abs(event.deltaY) >= COARSE_WHEEL_MIN_DELTA && Number.isInteger(event.deltaY);
}

function findVerticalScrollContainer(target: EventTarget | null, deltaY: number) {
  if (!(target instanceof HTMLElement)) return null;

  let element: HTMLElement | null = target;
  while (element && element !== document.body && element !== document.documentElement) {
    if (element.matches(NATIVE_SCROLL_SELECTOR)) return element;

    const style = window.getComputedStyle(element);
    const scrollable = element.scrollHeight > element.clientHeight + 1
      && /(auto|scroll|overlay)/.test(style.overflowY);

    if (scrollable) {
      const canConsume = deltaY < 0
        ? element.scrollTop > 0
        : element.scrollTop + element.clientHeight < element.scrollHeight - 1;
      if (canConsume) return element;
    }

    element = element.parentElement;
  }

  return null;
}

function isDocumentScrollLocked() {
  return window.getComputedStyle(document.documentElement).overflowY === "hidden"
    || window.getComputedStyle(document.body).overflowY === "hidden";
}

function writeScrollPosition(top: number) {
  const root = document.documentElement;
  const previousInlineScrollBehavior = root.style.scrollBehavior;

  // `behavior: "auto"` can still inherit `html { scroll-behavior: smooth }`.
  // Temporarily opt out so history restoration and reduced-motion jumps are
  // immediate without bringing back a per-frame scroll controller.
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
  const pathname = usePathname();
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

  useEffect(() => {
    const root = document.documentElement;
    const motionPreference = window.matchMedia(REDUCED_MOTION_QUERY);
    const ravajWindow = window as RavajWindow;
    let restoreFrame = 0;

    const cancelRestoration = () => {
      if (restoreFrame) window.cancelAnimationFrame(restoreFrame);
      restoreFrame = 0;
    };

    // Route restoration uses this bridge. User-driven scrolling stays native
    // except for coarse mouse-wheel steps, which use browser smooth scrolling.
    root.classList.remove("ravaj-smooth-scroll-active");

    const scrollTo = (top: number, options: SmoothScrollOptions = {}) => {
      cancelRestoration();
      const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      const nextTop = clamp(top, 0, maxScroll);
      if (options.immediate || motionPreference.matches) {
        writeScrollPosition(nextTop);
      } else {
        window.scrollTo({ top: nextTop, left: 0, behavior: "smooth" });
      }

      // Route content can continue sizing for a frame after history restores.
      // Retry only this one-shot restoration when the requested position was
      // beyond the height that existed at the first attempt.
      if (options.immediate && top > nextTop) {
        let attempts = 0;
        const retry = () => {
          restoreFrame = 0;
          attempts += 1;
          const availableMax = Math.max(0, root.scrollHeight - window.innerHeight);
          const restoredTop = clamp(top, 0, availableMax);
          writeScrollPosition(restoredTop);
          if (restoredTop < top && attempts < 12) {
            restoreFrame = window.requestAnimationFrame(retry);
          }
        };
        restoreFrame = window.requestAnimationFrame(retry);
      }
    };

    ravajWindow.__ravajSmoothScrollTo = scrollTo;

    if (isAdminRoute) {
      return () => {
        cancelRestoration();
        delete ravajWindow.__ravajSmoothScrollTo;
      };
    }

    let pendingTarget: number | null = null;
    let pendingDirection = 0;
    let resetTimer = 0;

    const clearPendingTarget = () => {
      pendingTarget = null;
      pendingDirection = 0;
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = 0;
    };

    const onWheel = (event: WheelEvent) => {
      cancelRestoration();
      if (
        event.defaultPrevented
        || event.ctrlKey
        || event.metaKey
        || event.shiftKey
        || event.deltaY === 0
        || Math.abs(event.deltaX) > Math.abs(event.deltaY)
        || !isCoarseWheel(event)
        || motionPreference.matches
        || isDocumentScrollLocked()
      ) {
        return;
      }

      const deltaY = normalizedWheelDelta(event);
      if (!deltaY || findVerticalScrollContainer(event.target, deltaY)) return;

      const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      if (maxScroll <= 0) return;

      const direction = Math.sign(deltaY);
      const baseTop = pendingTarget !== null && direction === pendingDirection
        ? pendingTarget
        : window.scrollY;
      const nextTop = clamp(baseTop + deltaY, 0, maxScroll);
      if (nextTop === baseTop) return;

      event.preventDefault();
      pendingTarget = nextTop;
      pendingDirection = direction;
      window.scrollTo({ top: nextTop, left: 0, behavior: "smooth" });

      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(clearPendingTarget, 420);
    };

    const onNativeInteraction = () => {
      clearPendingTarget();
      cancelRestoration();
    };
    const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) clearPendingTarget();
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", onNativeInteraction, { passive: true });
    window.addEventListener("touchstart", onNativeInteraction, { passive: true });
    window.addEventListener("keydown", onNativeInteraction);
    motionPreference.addEventListener("change", onMotionPreferenceChange);

    return () => {
      clearPendingTarget();
      cancelRestoration();
      root.classList.remove("ravaj-smooth-scroll-active");
      delete ravajWindow.__ravajSmoothScrollTo;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", onNativeInteraction);
      window.removeEventListener("touchstart", onNativeInteraction);
      window.removeEventListener("keydown", onNativeInteraction);
      motionPreference.removeEventListener("change", onMotionPreferenceChange);
    };
  }, [isAdminRoute]);

  return null;
}
