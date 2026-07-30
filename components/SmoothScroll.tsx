"use client";

import { useEffect } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const ACTIVE_CLASS = "ravaj-smooth-scroll-active";
const FRAME_MS = 1000 / 60;
const BASE_LERP = 0.105;
const WHEEL_MULTIPLIER = 1.18;
const MAX_WHEEL_DELTA = 420;
const STOP_EPSILON = 0.35;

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
  const fineInputBoost = magnitude > 0 && magnitude < 8 ? 2.2 : magnitude < 32 ? 1.45 : 1;

  return clamp(raw * fineInputBoost * WHEEL_MULTIPLIER, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA);
}

function canConsumeVerticalScroll(target: EventTarget | null, deltaY: number) {
  let element = target instanceof HTMLElement ? target : null;

  while (element && element !== document.body && element !== document.documentElement) {
    if (
      element.matches(
        "[data-native-scroll], [data-lenis-prevent], dialog, [role='dialog'], textarea, select, input[type='number'], input[type='range']",
      )
    ) {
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

function isDocumentScrollLocked() {
  const htmlOverflow = window.getComputedStyle(document.documentElement).overflowY;
  const bodyOverflow = window.getComputedStyle(document.body).overflowY;
  return htmlOverflow === "hidden" || bodyOverflow === "hidden";
}

export default function SmoothScroll() {
  useEffect(() => {
    const motionPreference = window.matchMedia(REDUCED_MOTION_QUERY);
    if (motionPreference.matches) return;

    const root = document.documentElement;
    root.classList.add(ACTIVE_CLASS);

    let animationFrame = 0;
    let previousFrameTime = performance.now();
    let renderedY = window.scrollY;
    let targetY = renderedY;
    let animating = false;

    const maximumScroll = () => Math.max(0, root.scrollHeight - window.innerHeight);

    const syncToNativePosition = () => {
      renderedY = clamp(window.scrollY, 0, maximumScroll());
      targetY = renderedY;
    };

    const stopAnimation = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      animating = false;
      syncToNativePosition();
    };

    const animate = (time: number) => {
      const elapsed = Math.min(48, Math.max(1, time - previousFrameTime));
      previousFrameTime = time;
      const frameAdjustedLerp = 1 - Math.pow(1 - BASE_LERP, elapsed / FRAME_MS);
      const distance = targetY - renderedY;

      if (Math.abs(distance) <= STOP_EPSILON) {
        renderedY = targetY;
        window.scrollTo({ top: renderedY, left: 0, behavior: "auto" });
        animationFrame = 0;
        animating = false;
        return;
      }

      renderedY += distance * frameAdjustedLerp;
      window.scrollTo({ top: renderedY, left: 0, behavior: "auto" });
      animationFrame = requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (animationFrame) return;
      previousFrameTime = performance.now();
      renderedY = window.scrollY;
      animating = true;
      animationFrame = requestAnimationFrame(animate);
    };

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

      if (!animating) {
        renderedY = window.scrollY;
        targetY = renderedY;
      }

      const nextTarget = clamp(targetY + deltaY, 0, maxScroll);
      const atBoundary = nextTarget === targetY
        && ((deltaY < 0 && targetY <= 0) || (deltaY > 0 && targetY >= maxScroll));

      if (atBoundary) return;

      event.preventDefault();
      targetY = nextTarget;
      startAnimation();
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
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("pointerdown", cancelForNativeInteraction, { passive: true });
    window.addEventListener("touchstart", cancelForNativeInteraction, { passive: true });
    window.addEventListener("keydown", cancelForNativeInteraction);
    window.addEventListener("hashchange", cancelForNativeInteraction);
    window.addEventListener("popstate", cancelForNativeInteraction);
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionPreference.addEventListener("change", onMotionPreferenceChange);

    return () => {
      stopAnimation();
      root.classList.remove(ACTIVE_CLASS);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", cancelForNativeInteraction);
      window.removeEventListener("touchstart", cancelForNativeInteraction);
      window.removeEventListener("keydown", cancelForNativeInteraction);
      window.removeEventListener("hashchange", cancelForNativeInteraction);
      window.removeEventListener("popstate", cancelForNativeInteraction);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionPreference.removeEventListener("change", onMotionPreferenceChange);
    };
  }, []);

  return null;
}
