"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { RouteLoading } from "./RouteLoading";
import { isPageNavigation, NAVIGATION_FINISH, NAVIGATION_START } from "@/lib/dashboard/navigation-progress";
import { navigationSkeleton } from "@/lib/dashboard/navigation-skeleton";

const BAR_DELAY = 72;
const SKELETON_DELAY = 150;
const FINISH_TIMEOUT = 12_000;
const STREAMING_PLACEHOLDER = "main [data-route-loading]:not([data-route-loading=calendar], [data-navigation-placeholder] *)";

function NavigationCommit({ onCommit }: { onCommit: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    const current = pathname + (search ? `?${search}` : "");
    if (previous.current !== null && previous.current !== current) queueMicrotask(onCommit);
    previous.current = current;
  }, [onCommit, pathname, search]);

  return null;
}

export function NavigationProgress() {
  const commit = useRef(() => {});
  const [bar, setBar] = useState(false);
  const [placeholderHref, setPlaceholderHref] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ href: string; offline: boolean } | null>(null);

  useEffect(() => {
    let settled = new URL(window.location.href);
    let target: URL | undefined;
    let barTimer: number | undefined;
    let skeletonTimer: number | undefined;
    let timeout: number | undefined;
    let boundary: MutationObserver | undefined;

    function clear() {
      window.clearTimeout(barTimer);
      window.clearTimeout(skeletonTimer);
      window.clearTimeout(timeout);
      boundary?.disconnect();
      boundary = undefined;
      target = undefined;
    }

    function end() {
      clear();
      settled = new URL(window.location.href);
      setBar(false);
      setPlaceholderHref(null);
      setFailure(null);
    }

    function fail(offline: boolean) {
      if (!target) return;
      const { pathname, search, hash } = target;
      if (offline) {
        clear();
        setBar(false);
      }
      setPlaceholderHref(null);
      setFailure({ href: pathname + search + hash, offline });
    }

    function start(href: string) {
      let destination: URL;
      try {
        destination = new URL(href, settled);
      } catch {
        return;
      }
      if (!isPageNavigation(settled, destination)) {
        if (target && settled.origin === destination.origin
          && settled.pathname === destination.pathname && settled.search === destination.search) end();
        return;
      }
      if (target?.href === destination.href) return;
      clear();
      target = destination;
      setFailure(null);
      setPlaceholderHref(null);
      barTimer = window.setTimeout(() => setBar(true), BAR_DELAY);
      if (destination.pathname !== settled.pathname) {
        skeletonTimer = window.setTimeout(() => {
          if (!document.querySelector(STREAMING_PLACEHOLDER)) setPlaceholderHref(destination.href);
        }, SKELETON_DELAY);
      }
      timeout = window.setTimeout(() => fail(false), FINISH_TIMEOUT);
    }

    function onCommit() {
      settled = new URL(window.location.href);
      const routeIsStreaming = () => document.querySelector(STREAMING_PLACEHOLDER);
      if (!target || !routeIsStreaming()) {
        end();
        return;
      }
      window.clearTimeout(skeletonTimer);
      setPlaceholderHref(null);
      boundary?.disconnect();
      boundary = new MutationObserver(() => {
        if (!routeIsStreaming()) end();
      });
      boundary.observe(document.body, { childList: true, subtree: true });
    }

    function onStart(event: Event) {
      const href: unknown = (event as CustomEvent).detail;
      if (typeof href === "string") start(href);
    }

    function onDocumentLink(event: MouseEvent) {
      // Next.js transitions are reported by instrumentation-client. This
      // listener covers native same-tab navigation and respects cancellation.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute("download") ||
          (anchor.target && anchor.target !== "_self") || anchor.relList.contains("external")) return;
      start(anchor.href);
    }

    const onBackForward = () => start(window.location.href);
    const onOffline = () => fail(true);

    commit.current = onCommit;
    document.addEventListener("click", onDocumentLink);
    window.addEventListener("popstate", onBackForward);
    window.addEventListener("offline", onOffline);
    window.addEventListener("pagehide", end);
    window.addEventListener("pageshow", end);
    window.addEventListener(NAVIGATION_FINISH, end);
    window.addEventListener(NAVIGATION_START, onStart);
    return () => {
      clear();
      document.removeEventListener("click", onDocumentLink);
      window.removeEventListener("popstate", onBackForward);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("pagehide", end);
      window.removeEventListener("pageshow", end);
      window.removeEventListener(NAVIGATION_FINISH, end);
      window.removeEventListener(NAVIGATION_START, onStart);
    };
  }, []);

  const notifyCommit = useCallback(() => commit.current(), []);
  const placeholder = placeholderHref ? navigationSkeleton(new URL(placeholderHref)) : null;
  return (
    <>
      <Suspense fallback={null}><NavigationCommit onCommit={notifyCommit} /></Suspense>
      {bar ? (
        <div data-navigation-progress role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[1000] h-[3px] bg-violet-700 motion-safe:animate-pulse dark:bg-violet-400">
          {!placeholder ? <span className="sr-only">در حال باز کردن صفحه…</span> : null}
        </div>
      ) : null}
      {placeholder ? (
        <div data-navigation-placeholder className="pointer-events-none fixed inset-x-0 bottom-0 top-16 z-40 overflow-hidden bg-[#fbf9ff] sm:top-[72px] xl:top-[84px] dark:bg-slate-950">
          <RouteLoading {...placeholder} />
        </div>
      ) : null}
      {failure ? (
        <aside data-navigation-delay role="alert" dir="rtl" className="fixed inset-x-4 bottom-4 z-[1001] mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-white p-4 text-sm text-slate-900 shadow-xl dark:border-violet-900 dark:bg-slate-900 dark:text-slate-100">
          <span>{failure.offline ? "ارتباط اینترنت قطع شد." : "باز کردن صفحه بیش از حد معمول طول کشیده است."}</span>
          <a href={failure.href} className="rounded-lg bg-violet-700 px-3 py-2 font-bold text-white">تلاش دوباره</a>
          <button type="button" onClick={() => setFailure(null)}>بستن</button>
        </aside>
      ) : null}
    </>
  );
}
