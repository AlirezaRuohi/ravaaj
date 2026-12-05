"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const ACTIVE_CLASS = "ravaj-smooth-scroll-active";
const NATIVE_SCROLL_SELECTOR = "[data-native-scroll], [data-lenis-prevent], dialog, [role='dialog'], textarea, select, input[type='number'], input[type='range']";
const SCROLL_KEYS = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "]);
const FRAME_MS = 1000 / 60;
const DAMPING_AT_60_FPS = 0.072;
const WHEEL_MULTIPLIER = 1.04;
const MAX_WHEEL_DELTA = 460;
const STOP_EPSILON = 0.42;
const KEYBOARD_STEP = 92;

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

  const raw = event.deltaY * unit;
  const magnitude = Math.abs(raw);
  const fineInputBoost = magnitude > 0 && magnitude < 8 ? 2.35 : magnitude < 30 ? 1.5 : 1;

  return clamp(raw * fineInputBoost * WHEEL_MULTIPLIER, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA);
}

function canConsumeVerticalScroll(target: EventTarget | null, deltaY: number) {
  let element = target instanceof HTMLElement ? target : null;

  while (element && element !== document.body && element !== document.documentElement) {
    if (element.matches(NATIVE_SCROLL_SELECTOR)) {
      return true;
    }

    const style = window.getComputedStyle(element);
    const scrollable = /(auto|scroll|overlay)/.test(style.overflowY)
      && element.scrollHeight > element.clientHeight + 1;

    if (scrollable) {
      if (deltaY < 0 && element.scrollTop > 0) return true;
      if (deltaY > 0 && element.scrollTop + element.clientHeight < element.scrollHeight - 1) return true;
    }

    element = element.parentElement;
  }

  return false;
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']"));
}

function isDocumentScrollLocked() {
  const htmlOverflow = window.getComputedStyle(document.documentElement).overflowY;
  const bodyOverflow = window.getComputedStyle(document.body).overflowY;
  return htmlOverflow === "hidden" || bodyOverflow === "hidden";
}

function writeScrollPosition(top: number) {
  // Directly assigning scrollTop bypasses CSS scroll-behavior. That keeps the
  // RAF interpolation deterministic while ordinary programmatic navigation can
  // still use the browser's smooth behavior.
  document.documentElement.scrollTop = top;
  document.body.scrollTop = top;
}

export default function SmoothScroll() {
  const pathname = usePathname();
  const isLandingPage = pathname === "/";
  const usesNativeDocumentScroll =
    pathname === "/admin"
    || pathname.startsWith("/admin/")
    || pathname === "/me"
    || pathname.startsWith("/me/");

  useEffect(() => {
    const motionPreference = window.matchMedia(REDUCED_MOTION_QUERY);
    const root = document.documentElement;
    const ravajWindow = window as RavajWindow;
    const scrollNatively = (top: number, options?: SmoothScrollOptions) => {
      window.scrollTo({ top, left: 0, behavior: options?.immediate ? "instant" : "auto" });
    };

    if (isLandingPage) {
      const lenis = new Lenis({
        autoRaf: true,
        // Ease toward the target across frames to keep the first wheel step gradual.
        lerp: 0.095,
        syncTouch: false,
        stopInertiaOnNavigate: true,
        allowNestedScroll: true,
        prevent: (node) => node.matches(NATIVE_SCROLL_SELECTOR),
        virtualScroll: ({ deltaX, deltaY, event }) => {
          if (!(event instanceof WheelEvent)) return true;

          const useNativeWheel = motionPreference.matches
            || event.defaultPrevented
            || event.ctrlKey
            || event.metaKey
            || event.shiftKey
            || Math.abs(deltaX) > Math.abs(deltaY)
            || isDocumentScrollLocked();

          // Start a reversal at the visible position instead of the queued target.
          if (lenis.isScrolling === "smooth" && (useNativeWheel || deltaY * (lenis.targetScroll - lenis.actualScroll) < 0)) {
            lenis.reset();
          }

          return !useNativeWheel;
        },
      });

      const cancelForScrollKey = (event: KeyboardEvent) => {
        if (lenis.isScrolling === "smooth" && SCROLL_KEYS.has(event.key) && !isEditableTarget(event.target)) {
          lenis.reset();
        }
      };
      window.addEventListener("keydown", cancelForScrollKey);

      ravajWindow.__ravajSmoothScrollTo = (top, options) => {
        if (options?.immediate) {
          scrollNatively(top, options);
          lenis.reset();
          return;
        }

        lenis.scrollTo(top);
      };

      return () => {
        window.removeEventListener("keydown", cancelForScrollKey);
        lenis.destroy();
        delete ravajWindow.__ravajSmoothScrollTo;
      };
    }

    if (usesNativeDocumentScroll || motionPreference.matches) {
      root.classList.remove(ACTIVE_CLASS);
      ravajWindow.__ravajSmoothScrollTo = scrollNatively;
      return () => {
        delete ravajWindow.__ravajSmoothScrollTo;
      };
    }

    root.classList.add(ACTIVE_CLASS);

    let animationFrame = 0;
    let previousFrameTime = performance.now();
    let renderedY = window.scrollY;
    let targetY = renderedY;
    let animating = false;
    let lastInputDirection = 0;

    const maximumScroll = () => Math.max(0, root.scrollHeight - window.innerHeight);

    const syncToNativePosition = () => {
      renderedY = clamp(window.scrollY, 0, maximumScroll());
      targetY = renderedY;
      lastInputDirection = 0;
    };

    const stopAnimation = (sync = true) => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      animating = false;
      if (sync) syncToNativePosition();
    };

    const animate = (time: number) => {
      const elapsed = Math.min(50, Math.max(1, time - previousFrameTime));
      previousFrameTime = time;
      const frameAdjustedDamping = 1 - Math.pow(1 - DAMPING_AT_60_FPS, elapsed / FRAME_MS);
      const distance = targetY - renderedY;

      if (Math.abs(distance) <= STOP_EPSILON) {
        renderedY = targetY;
        writeScrollPosition(renderedY);
        animationFrame = 0;
        animating = false;
        lastInputDirection = 0;
        return;
      }

      renderedY += distance * frameAdjustedDamping;
      writeScrollPosition(renderedY);
      animationFrame = requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (animationFrame) return;
      previousFrameTime = performance.now();
      animating = true;
      animationFrame = requestAnimationFrame(animate);
    };

    const setTarget = (nextTarget: number, direction: number) => {
      const nativeY = clamp(window.scrollY, 0, maximumScroll());
      const motionDirection = Math.sign(targetY - renderedY);

      if (!animating) {
        renderedY = nativeY;
        targetY = nativeY;
      } else if (direction !== 0 && motionDirection !== 0 && direction !== motionDirection) {
        // Discard pending inertia immediately on direction reversal. Without
        // this reset, upward input can first continue downward and then snap.
        renderedY = nativeY;
        targetY = nativeY;
      }

      targetY = clamp(nextTarget, 0, maximumScroll());
      lastInputDirection = direction;
      startAnimation();
    };

    const smoothScrollTo = (top: number, options: SmoothScrollOptions = {}) => {
      const nextTop = clamp(top, 0, maximumScroll());

      if (options.immediate) {
        stopAnimation(false);
        renderedY = nextTop;
        targetY = nextTop;
        writeScrollPosition(nextTop);
        lastInputDirection = 0;
        return;
      }

      const nativeY = clamp(window.scrollY, 0, maximumScroll());
      renderedY = nativeY;
      targetY = nativeY;
      setTarget(nextTop, Math.sign(nextTop - nativeY));
    };

    ravajWindow.__ravajSmoothScrollTo = smoothScrollTo;

    const onWheel = (event: WheelEvent) => {
      if (
        event.defaultPrevented
        || event.ctrlKey
        || event.metaKey
        || event.shiftKey
        || event.deltaY === 0
        || Math.abs(event.deltaX) > Math.abs(event.deltaY)
        || isDocumentScrollLocked()
      ) {
        return;
      }

      const deltaY = normalizedWheelDelta(event);
      if (!deltaY) return;

      if (canConsumeVerticalScroll(event.target, deltaY)) {
        stopAnimation();
        return;
      }

      const maxScroll = maximumScroll();
      if (maxScroll <= 0) return;

      const direction = Math.sign(deltaY);
      const nativeY = clamp(window.scrollY, 0, maxScroll);
      const baseTarget = animating && direction === lastInputDirection ? targetY : nativeY;
      const nextTarget = clamp(baseTarget + deltaY, 0, maxScroll);
      const atBoundary = nextTarget === nativeY
        && ((deltaY < 0 && nativeY <= 0) || (deltaY > 0 && nativeY >= maxScroll));

      if (atBoundary) return;

      event.preventDefault();
      setTarget(nextTarget, direction);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented
        || event.altKey
        || event.ctrlKey
        || event.metaKey
        || isEditableTarget(event.target)
        || isDocumentScrollLocked()
      ) {
        return;
      }

      let nextTarget: number | null = null;
      const current = animating ? targetY : window.scrollY;

      switch (event.key) {
        case "ArrowDown":
          nextTarget = current + KEYBOARD_STEP;
          break;
        case "ArrowUp":
          nextTarget = current - KEYBOARD_STEP;
          break;
        case "PageDown":
          nextTarget = current + window.innerHeight * 0.86;
          break;
        case "PageUp":
          nextTarget = current - window.innerHeight * 0.86;
          break;
        case " ":
          nextTarget = current + window.innerHeight * (event.shiftKey ? -0.86 : 0.86);
          break;
        case "Home":
          nextTarget = 0;
          break;
        case "End":
          nextTarget = maximumScroll();
          break;
        default:
          return;
      }

      event.preventDefault();
      setTarget(nextTarget, Math.sign(nextTarget - window.scrollY));
    };

    const onNativeScroll = () => {
      if (!animating) syncToNativePosition();
    };

    const cancelForNativeInteraction = () => stopAnimation();
    const onResize = () => {
      const maxScroll = maximumScroll();
      renderedY = clamp(renderedY, 0, maxScroll);
      targetY = clamp(targetY, 0, maxScroll);
    };
    const onVisibilityChange = () => {
      if (document.hidden) stopAnimation();
    };
    const onMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      stopAnimation();
      root.classList.remove(ACTIVE_CLASS);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      ravajWindow.__ravajSmoothScrollTo = scrollNatively;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointerdown", cancelForNativeInteraction, { passive: true });
    window.addEventListener("touchstart", cancelForNativeInteraction, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("hashchange", cancelForNativeInteraction);
    window.addEventListener("popstate", cancelForNativeInteraction);
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionPreference.addEventListener("change", onMotionPreferenceChange);

    return () => {
      stopAnimation();
      root.classList.remove(ACTIVE_CLASS);
      delete ravajWindow.__ravajSmoothScrollTo;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", cancelForNativeInteraction);
      window.removeEventListener("touchstart", cancelForNativeInteraction);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("hashchange", cancelForNativeInteraction);
      window.removeEventListener("popstate", cancelForNativeInteraction);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionPreference.removeEventListener("change", onMotionPreferenceChange);
    };
  }, [isLandingPage, usesNativeDocumentScroll]);

  return null;
}
