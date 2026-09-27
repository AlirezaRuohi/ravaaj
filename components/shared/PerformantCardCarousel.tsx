"use client";

import {
  Children,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ChevronRight } from "lucide-react";

type DragAxis = "pending" | "horizontal" | "vertical" | null;

type PerformantCardCarouselProps = {
  children: ReactNode;
  labels: string[];
  accent: string;
  ariaLabel: string;
  swipeHint: string;
  listName?: string;
};

const AXIS_LOCK_DISTANCE = 9;
const HORIZONTAL_LOCK_RATIO = 1.08;
const DECK_SETTLE_MS = 380;
const DECK_SNAP_BACK_MS = 300;
const DECK_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

function resetDeckItem(item: HTMLDivElement | null) {
  if (!item) return;

  delete item.dataset.preview;
  item.style.removeProperty("transform");
  item.style.removeProperty("opacity");
  item.style.removeProperty("z-index");
  item.style.removeProperty("pointer-events");
  item.style.removeProperty("transition");
}

export default function PerformantCardCarousel({
  children,
  labels,
  accent,
  ariaLabel,
  swipeHint,
  listName,
}: PerformantCardCarouselProps) {
  const items = Children.toArray(children);
  const itemCount = items.length;
  const viewportRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pointerIdRef = useRef<number | null>(null);
  const dragAxisRef = useRef<DragAxis>(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragOffsetRef = useRef(0);
  const pendingOffsetRef = useRef(0);
  const frameRef = useRef(0);
  const previewIndexRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const settlingRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const currentIndex = activeIndex < itemCount ? activeIndex : 0;

  useEffect(() => () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
  }, []);

  const resetInlineDeck = () => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    settlingRef.current = false;

    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }

    itemRefs.current.forEach(resetDeckItem);
    previewIndexRef.current = null;
    viewportRef.current?.removeAttribute("data-dragging");
  };

  // Keep the physical swipe gesture alive even for a single card: it drags and snaps back.
  // Only the "next card" preview requires more than one item.
  const applyDragFrame = (offset: number) => {
    const viewport = viewportRef.current;
    const activeItem = itemRefs.current[currentIndex];
    if (!viewport || !activeItem || itemCount <= 0) return;

    const width = Math.max(1, viewport.clientWidth);
    const ratio = Math.min(1, Math.abs(offset) / Math.max(width * 0.42, 1));
    const direction = offset >= 0 ? 1 : -1;
    const previewIndex = itemCount > 1
      ? wrapIndex(currentIndex + direction, itemCount)
      : currentIndex;
    const previewItem = itemCount > 1 ? itemRefs.current[previewIndex] : null;

    if (previewIndexRef.current !== null && previewIndexRef.current !== previewIndex) {
      resetDeckItem(itemRefs.current[previewIndexRef.current]);
    }

    previewIndexRef.current = previewIndex;

    const exitRotate = (offset / width) * -5;
    activeItem.style.transform = `translate3d(${offset}px, ${ratio * 1.5}px, 0) rotate(${exitRotate}deg) scale(${1 - ratio * 0.012})`;
    activeItem.style.opacity = String(1 - ratio * 0.14);
    activeItem.style.zIndex = "30";
    activeItem.style.pointerEvents = "auto";

    if (previewItem && previewItem !== activeItem) {
      const previewX = direction > 0 ? -14 + ratio * 14 : 14 - ratio * 14;
      previewItem.dataset.preview = "true";
      previewItem.style.transform = `translate3d(${previewX}px, ${3 - ratio * 3}px, 0) rotate(${direction * 0.8 * (1 - ratio)}deg) scale(${0.975 + ratio * 0.025})`;
      previewItem.style.opacity = String(0.12 + ratio * 0.88);
      previewItem.style.zIndex = "20";
      previewItem.style.pointerEvents = "none";
    }
  };

  const scheduleDragFrame = (offset: number) => {
    pendingOffsetRef.current = offset;
    if (frameRef.current) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      applyDragFrame(pendingOffsetRef.current);
    });
  };

  const goToIndex = (index: number) => {
    resetInlineDeck();
    setActiveIndex(wrapIndex(index, itemCount));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // A new gesture should never have to wait for the previous settle animation.
    // Commit the next card immediately, then let the visual settle keep running;
    // touching again simply cancels the remaining cleanup and starts a fresh drag.
    if (settlingRef.current) {
      resetInlineDeck();
    }

    if (
      itemCount <= 0
      || (event.pointerType === "mouse" && event.button !== 0)
      || (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches)
    ) {
      return;
    }

    pointerIdRef.current = event.pointerId;
    dragAxisRef.current = "pending";
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    dragOffsetRef.current = 0;
    pendingOffsetRef.current = 0;
    suppressClickRef.current = false;

    // Capture from pointer-down so quick horizontal swipes cannot lose their pointer-up
    // when the finger leaves the card. Native vertical scrolling is still preserved by
    // touch-action: pan-y and the axis lock below; browsers may cancel the pointer for it.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Some browsers can reject capture during gesture arbitration; pointer-leave is a fallback.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId || dragAxisRef.current === null) return;

    const deltaX = event.clientX - dragStartRef.current.x;
    const deltaY = event.clientY - dragStartRef.current.y;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (dragAxisRef.current === "pending") {
      if (Math.max(absX, absY) < AXIS_LOCK_DISTANCE) return;

      if (absY > absX * HORIZONTAL_LOCK_RATIO) {
        dragAxisRef.current = "vertical";
        return;
      }

      if (absX <= absY) return;

      dragAxisRef.current = "horizontal";
      event.currentTarget.dataset.dragging = "true";

      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture can fail if the browser already handed the gesture to native scrolling.
      }
    }

    if (dragAxisRef.current !== "horizontal") return;

    event.preventDefault();
    const width = Math.max(1, viewportRef.current?.clientWidth ?? 1);
    const maxDrag = width * 0.58;
    const boundedDelta = Math.max(-maxDrag, Math.min(maxDrag, deltaX));

    dragOffsetRef.current = boundedDelta;
    if (Math.abs(boundedDelta) > AXIS_LOCK_DISTANCE) {
      suppressClickRef.current = true;
    }
    scheduleDragFrame(boundedDelta);
  };

  const finishDrag = (event?: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current === null) return;

    const wasHorizontal = dragAxisRef.current === "horizontal";
    const finalOffset = dragOffsetRef.current;
    const viewport = viewportRef.current;

    if (event && event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // The pointer may already be released by the browser.
      }
    }

    pointerIdRef.current = null;
    dragAxisRef.current = null;
    dragOffsetRef.current = 0;
    pendingOffsetRef.current = 0;

    if (!wasHorizontal) {
      viewport?.removeAttribute("data-dragging");
      return;
    }

    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      applyDragFrame(finalOffset);
    }

    const width = Math.max(1, viewport?.clientWidth ?? 1);
    const threshold = Math.min(88, Math.max(46, width * 0.13));
    let nextIndex = currentIndex;

    if (finalOffset > threshold) nextIndex = wrapIndex(currentIndex + 1, itemCount);
    if (finalOffset < -threshold) nextIndex = wrapIndex(currentIndex - 1, itemCount);

    viewport?.removeAttribute("data-dragging");

    const activeItem = itemRefs.current[currentIndex];
    const previewIndex = previewIndexRef.current;
    const previewItem = previewIndex !== null && previewIndex !== currentIndex
      ? itemRefs.current[previewIndex]
      : null;

    if (nextIndex !== currentIndex && activeItem && previewItem) {
      settlingRef.current = true;
      const direction = finalOffset >= 0 ? 1 : -1;
      const exitX = direction * Math.max(width * 0.82, 260);

      activeItem.style.transition = `transform ${DECK_SETTLE_MS}ms ${DECK_EASING}, opacity 300ms ease`;
      previewItem.style.transition = `transform ${DECK_SETTLE_MS}ms ${DECK_EASING}, opacity 320ms ease`;
      activeItem.style.pointerEvents = "none";
      previewItem.style.pointerEvents = "none";

      // Commit the logical card now instead of after 380ms. This keeps the
      // transition visible while making the next swipe available immediately.
      setActiveIndex(nextIndex);

      requestAnimationFrame(() => {
        activeItem.style.transform = `translate3d(${exitX}px, 5px, 0) rotate(${direction * -4.5}deg) scale(0.985)`;
        activeItem.style.opacity = "0";
        previewItem.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
        previewItem.style.opacity = "1";
      });

      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        resetInlineDeck();
      }, DECK_SETTLE_MS);
      return;
    }

    if (activeItem) {
      settlingRef.current = true;
      activeItem.style.transition = `transform ${DECK_SNAP_BACK_MS}ms ${DECK_EASING}, opacity 240ms ease`;
      requestAnimationFrame(() => {
        activeItem.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
        activeItem.style.opacity = "1";
      });
      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        resetInlineDeck();
      }, DECK_SNAP_BACK_MS);
      return;
    }

    resetInlineDeck();
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className="relative">
      <div
        ref={viewportRef}
        role="region"
        aria-label={ariaLabel}
        aria-roledescription="carousel"
        dir="rtl"
        className="ravaj-card-deck-viewport overflow-hidden pb-1 lg:overflow-visible lg:pb-0"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={finishDrag}
        onLostPointerCapture={finishDrag}
        onClickCapture={handleClickCapture}
        onDragStart={(event) => event.preventDefault()}
      >
        <div
          itemScope={listName ? true : undefined}
          itemType={listName ? "https://schema.org/ItemList" : undefined}
          aria-label={listName}
          className="ravaj-card-deck-stage grid touch-pan-y select-none items-stretch lg:grid-cols-3 lg:gap-4 xl:gap-5"
        >
          {listName ? <meta itemProp="name" content={listName} /> : null}
          {listName ? <meta itemProp="numberOfItems" content={String(itemCount)} /> : null}

          {items.map((child, index) => (
            <div
              key={index}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              data-index={index}
              data-active={currentIndex === index ? "true" : undefined}
              aria-label={`کارت ${index + 1} از ${itemCount}`}
              className="ravaj-card-deck-item col-start-1 row-start-1 min-w-0 lg:col-auto lg:row-auto"
            >
              <div className="relative h-full">{child}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-col items-center justify-center gap-2.5 lg:hidden">
        <div dir="rtl" className="inline-flex items-center gap-2 rounded-full border border-slate-100 bg-white px-3 py-2">
          {labels.map((label, index) => (
            <button
              key={`${label}-${index}`}
              type="button"
              aria-label={`نمایش ${label}`}
              aria-current={currentIndex === index ? "true" : undefined}
              onClick={() => goToIndex(index)}
              className={
                currentIndex === index
                  ? "h-2.5 w-9 rounded-full transition-[width,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                  : "h-2.5 w-2.5 rounded-full bg-slate-300 transition-[width,background-color] duration-200 hover:bg-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              }
              style={currentIndex === index ? ({ backgroundColor: accent } as CSSProperties) : undefined}
            />
          ))}
        </div>

        {itemCount > 1 ? (
          <div dir="rtl" className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-slate-500 ring-1 ring-slate-100">
            <span className="relative flex h-5 w-9 items-center overflow-hidden rounded-full border border-slate-200 bg-white">
              <span className="ravaj-card-deck-swipe-knob absolute inset-y-0 left-[7px] my-auto h-2.5 w-2.5 rounded-full bg-slate-300" />
            </span>
            <span>{swipeHint}</span>
            <ChevronRight className="ravaj-card-deck-swipe-arrow h-3.5 w-3.5" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
