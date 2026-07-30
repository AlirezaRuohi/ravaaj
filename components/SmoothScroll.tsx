"use client";

import { useEffect } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const ACTIVE_CLASS = "ravaj-smooth-scroll-active";
const WHEEL_LERP_PER_SECOND = 12;
const MAX_WHEEL_DELTA = 220;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizedWheelDelta(event: WheelEvent) {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE
    ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
      ? window.innerHeight
      : 1;

  return clamp(event.deltaY * unit, -MAX_WHEEL_DELTA, MAX_WHEEL_DELTA);
}

function canConsumeVerticalScroll(target: EventTarget | null, deltaY: number) {
  let element = target instanceof HTMLElement ? target : null;

  while (element && element !== document.body && element !== document.documentElement) {
    if (
      element.hasAttribute("data-native-scroll")
      || element.hasAttribute("data-lenis-prevent")
      || element.getAttribute("role") === "dialog"
    ) {
      const style = window.getComputedStyle(element);
      const scrollable = /(auto|scroll|overlay)/.test(style.overflowY)
        && element.scrollHeight > element.clientHeight + 1;

      if (!scrollable) return true;
      if (deltaY < 0 && element.scrollTop > 0) return true;
      if (deltaY > 0 && element.scrollTop + element.clientHeight < element.scrollHeight - 1) return true;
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
    let targetY = window.scrollY;
    let animating = false;

    const maximumScroll = () => Math.max(0, root.scrollHeight - window.innerHeight);

    const stopAnimation = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      animating = false;
      targetY = clamp(window.scrollY, 0, maximumScroll());
    };

    const animate = (time: number) => {
      const currentY = window.scrollY;
      const distance = targetY - currentY;

      if (Math.abs(distance) < 0.45) {
        window.scrollTo(0, targetY);
        animationFrame = 0;
        animating = false;
        return;
      }

      const elapsed = Math.min(40, Math.max(0, time - previousFrameTime));
      previousFrameTime = time;
      const smoothing = 1 - Math.exp(-(WHEEL_LERP_PER_SECOND * elapsed) / 1000);
      window.scrollTo(0, currentY + distance * smoothing);
      animationFrame = requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (animationFrame) return;
      previousFrameTime = performance.now();
      animating = true;
      animationFrame = requestAnimationFrame(animate);
    };

    const onWheel = (event: WheelEvent) => {
      if (
        event.defaultPrevented
        || event.ctrlKey
        || event.metaKey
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

      const nextTarget = clamp(targetY + deltaY, 0, maxScroll);
      const atBoundary = nextTarget === targetY
        && ((deltaY < 0 && targetY <= 0) || (deltaY > 0 && targetY >= maxScroll));

      if (atBoundary) {
        if (animating && Math.abs(targetY - window.scrollY) > 0.45) event.preventDefault();
        return;
      }

      event.preventDefault();
      targetY = nextTarget;
      startAnimation();
    };

    const onNativeScroll = () => {
      if (!animating) targetY = clamp(window.scrollY, 0, maximumScroll());
    };

    const cancelForNativeInteraction = () => stopAnimation();
    const onResize = () => {
      targetY = clamp(targetY, 0, maximumScroll());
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
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionPreference.removeEventListener("change", onMotionPreferenceChange);
    };
  }, []);

  return null;
}
