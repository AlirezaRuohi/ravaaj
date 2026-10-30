"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useHasMounted } from "@/lib/hooks/useHasMounted";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

/**
 * سیستمِ تول‌تیپِ سراسریِ رواج.
 *
 * یک‌بار در ریشهٔ سایت سوار می‌شود و جایگزینِ تول‌تیپِ بومیِ مرورگر می‌شود:
 *  • روی هاور/فوکوسِ هر عنصر، نزدیک‌ترین والدِ دارای `data-tooltip` یا `title` پیدا می‌شود.
 *  • اگر عنصر `title` داشته باشد، مقدارش به `data-tooltip` منتقل و `title` حذف می‌شود
 *    تا تول‌تیپِ پیش‌فرضِ مرورگر (همان که خودکار کنار موس ظاهر می‌شد) دیگر هرگز نمایش داده نشود.
 *  • یک تول‌تیپِ اختصاصیِ زیبا بالای عنصر نشان داده می‌شود (با clamp به لبهٔ صفحه + فلش).
 *
 * برای کدِ جدید کافی است روی هر عنصر `data-tooltip="متن"` بگذاری.
 */

const SHOW_DELAY = 130; // ms — تأخیر پیش‌فرض صفحات عمومی
const GAP = 9; // فاصلهٔ تول‌تیپ تا عنصر
const EDGE = 8; // حاشیهٔ امن از لبهٔ صفحه
const TOOLTIP_ID = "ravaj-global-tooltip";

type TipData = { text: string; rect: DOMRect; instant: boolean };
type Coords = { left: number; top: number; placement: "top" | "bottom"; arrowLeft: number };

// آیا متنِ این عنصر به‌خاطرِ truncate (تک‌خطی) یا line-clamp (چندخطی) بریده شده است؟
function isTextTruncated(el: Element): boolean {
  if (el.nodeType !== 1) return false;
  const node = el as HTMLElement;
  const style = window.getComputedStyle(node);
  const clamp = style.webkitLineClamp !== "" && style.webkitLineClamp !== "none";
  const ellipsis = style.textOverflow === "ellipsis";
  const nowrap = style.whiteSpace === "nowrap";
  const hidden = style.overflow === "hidden" || style.overflowX === "hidden" || style.overflowY === "hidden";
  const overX = node.scrollWidth > node.clientWidth + 1;
  const overY = node.scrollHeight > node.clientHeight + 1;
  if (clamp && overY) return true; // چندخطیِ بریده‌شده
  if ((ellipsis || nowrap) && hidden && overX) return true; // تک‌خطیِ بریده‌شده
  return false;
}

// متنِ تول‌تیپِ یک عنصر: data-tooltip/title؛ وگرنه — اگر متنش جا نشده — متنِ کاملِ خودش.
function readTooltip(el: Element): string {
  const title = el.getAttribute("title");
  if (title !== null) {
    const trimmed = title.trim();
    if (trimmed && !el.getAttribute("data-tooltip")) el.setAttribute("data-tooltip", trimmed);
    el.removeAttribute("title"); // کشتنِ تول‌تیپِ بومی
  }
  const dt = (el.getAttribute("data-tooltip") || "").trim();
  if (dt) return dt;
  // فال‌بکِ خودکار: متنی که جا نشده، متنِ کاملش را روی هاور نشان بده (در هر صفحه‌ای).
  if (isTextTruncated(el)) return (el.textContent || "").replace(/\s+/g, " ").trim();
  return "";
}

// نزدیک‌ترین «هاست»: عنصرِ دارای data-tooltip/title، وگرنه نزدیک‌ترین والدِ متنیِ بریده‌شده.
function findTooltipHost(target: Element | null): Element | null {
  if (!target) return null;
  const attrHost = target.closest?.("[data-tooltip], [title]") ?? null;
  if (attrHost) return attrHost;
  let node: Element | null = target;
  for (let i = 0; node && i < 4; i++) {
    if (node.nodeType === 1 && isTextTruncated(node)) return node;
    node = node.parentElement;
  }
  return null;
}

export default function GlobalTooltip() {
  const mounted = useHasMounted();
  const [tip, setTip] = useState<TipData | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [visible, setVisible] = useState(false);

  const hostRef = useRef<Element | null>(null);
  const tipElRef = useRef<HTMLDivElement | null>(null);
  const showTimer = useRef<number | null>(null);
  const hideTimer = useRef<number | null>(null);


  // تضمینِ سراسری: هر `title`ِ موجود/جدید فوراً به `data-tooltip` منتقل و حذف می‌شود تا
  // تول‌تیپِ بومیِ مرورگر هیچ‌وقت — حتی پیش از هاور — ظاهر نشود.
  useEffect(() => {
    if (!mounted) return;
    const migrateElement = (element: Element) => {
      if (element.hasAttribute("title")) readTooltip(element);
      element.querySelectorAll("[title]").forEach((item) => readTooltip(item));
    };

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          const target = mutation.target;
          if (target instanceof Element && target.hasAttribute("title")) readTooltip(target);
          continue;
        }

        mutation.addedNodes.forEach((node) => {
          if (node instanceof Element) migrateElement(node);
        });
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["title"] });

    let idleHandle: number | null = null;
    let fallbackTimer: number | null = null;
    const migrateExisting = () => {
      document.querySelectorAll("[title]").forEach((element) => readTooltip(element));
    };

    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(migrateExisting, { timeout: 2500 });
    } else {
      fallbackTimer = window.setTimeout(migrateExisting, 1500);
    }

    return () => {
      observer.disconnect();
      if (idleHandle !== null) window.cancelIdleCallback(idleHandle);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;

    const clearTimers = () => {
      if (showTimer.current) { window.clearTimeout(showTimer.current); showTimer.current = null; }
      if (hideTimer.current) { window.clearTimeout(hideTimer.current); hideTimer.current = null; }
    };

    const hide = () => {
      if (showTimer.current) { window.clearTimeout(showTimer.current); showTimer.current = null; }
      const host = hostRef.current;
      if (host && host.getAttribute("aria-describedby") === TOOLTIP_ID) host.removeAttribute("aria-describedby");
      hostRef.current = null;
      setVisible(false);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => {
        if (!hostRef.current) { setTip(null); setCoords(null); }
      }, 150);
    };

    const show = (host: Element) => {
      const text = readTooltip(host);
      if (!text) return;
      if (hideTimer.current) { window.clearTimeout(hideTimer.current); hideTimer.current = null; }
      if (showTimer.current) window.clearTimeout(showTimer.current);
      hostRef.current = host;
      const instant = host.getAttribute("data-tooltip-instant") === "true";
      const reveal = () => {
        if (hostRef.current !== host || !host.isConnected) return;
        host.setAttribute("aria-describedby", TOOLTIP_ID);
        setVisible(false);
        setTip({ text, rect: host.getBoundingClientRect(), instant });
      };
      if (instant) {
        reveal();
        return;
      }
      showTimer.current = window.setTimeout(reveal, SHOW_DELAY);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return; // لمسی: تول‌تیپِ هاوری نداریم
      const host = findTooltipHost(e.target as Element | null);
      if (!host || host === hostRef.current) return;
      show(host);
    };

    const onPointerOut = (e: PointerEvent) => {
      const host = hostRef.current;
      if (!host) { if (showTimer.current) { window.clearTimeout(showTimer.current); showTimer.current = null; } return; }
      const related = e.relatedTarget as Node | null;
      if (related && host.contains(related)) return; // جابه‌جایی درونِ خودِ عنصر
      hide();
    };

    const onFocusIn = (e: FocusEvent) => {
      const host = findTooltipHost(e.target as Element | null);
      if (!host || host === hostRef.current) return;
      show(host);
    };

    const onScrollResize = () => { if (hostRef.current) hide(); };
    const onPointerDown = () => hide();
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };

    document.addEventListener("pointerover", onPointerOver, true);
    document.addEventListener("pointerout", onPointerOut, true);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("focusout", hide, true);
    window.addEventListener("scroll", onScrollResize, true);
    window.addEventListener("resize", onScrollResize);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      clearTimers();
      document.removeEventListener("pointerover", onPointerOver, true);
      document.removeEventListener("pointerout", onPointerOut, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", hide, true);
      window.removeEventListener("scroll", onScrollResize, true);
      window.removeEventListener("resize", onScrollResize);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [mounted]);

  // پس از رندرِ تول‌تیپ، اندازه‌اش را می‌سنجیم و موقعیت + جهت + جای فلش را محاسبه و سپس fade-in می‌کنیم.
  // (تول‌تیپ تا محاسبهٔ مختصات opacity:0 است، پس پرشِ بصری ندارد.)
  useEffect(() => {
    if (!tip || !tipElRef.current) return;
    const el = tipElRef.current;
    const { width, height } = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const r = tip.rect;
    const hostCenterX = r.left + r.width / 2;

    let placement: "top" | "bottom" = "top";
    let top = r.top - GAP - height;
    if (top < EDGE) {
      placement = "bottom";
      top = r.bottom + GAP;
      if (top + height > vh - EDGE) top = Math.max(EDGE, vh - EDGE - height);
    }

    const left = Math.min(Math.max(EDGE, hostCenterX - width / 2), Math.max(EDGE, vw - width - EDGE));
    const arrowLeft = Math.min(Math.max(14, hostCenterX - left), Math.max(14, width - 14));

    const cancelCoords = scheduleEffectTask(() => setCoords({ left, top, placement, arrowLeft }));
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => {
      cancelCoords();
      cancelAnimationFrame(raf);
    };
  }, [tip]);

  if (!mounted || !tip) return null;

  const ready = coords !== null;

  return createPortal(
    <div
      id={TOOLTIP_ID}
      role="tooltip"
      ref={tipElRef}
      dir="rtl"
      style={{
        position: "fixed",
        left: ready ? coords.left : -9999,
        top: ready ? coords.top : -9999,
        zIndex: 2147483600,
      }}
      className={[
        "pointer-events-none max-w-[260px] select-none rounded-xl bg-slate-900 px-3 py-2 text-center text-[11.5px] font-bold leading-5 text-white shadow-[0_12px_34px_rgba(2,6,23,0.30)] ring-1 ring-white/10",
        `transition-[opacity,transform] ${tip.instant ? "duration-75" : "duration-150"} ease-out`,
        visible ? "opacity-100 translate-y-0 scale-100" : `opacity-0 scale-95 ${coords?.placement === "bottom" ? "-translate-y-1" : "translate-y-1"}`,
      ].join(" ")}
    >
      {tip.text}
      <span
        aria-hidden="true"
        className="absolute h-2.5 w-2.5 rotate-45 bg-slate-900"
        style={{
          left: ready ? coords.arrowLeft - 5 : 0,
          ...(coords?.placement === "bottom" ? { top: -4 } : { bottom: -4 }),
        }}
      />
    </div>,
    document.body,
  );
}
