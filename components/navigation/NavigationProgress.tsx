"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { RouteLoading } from "./RouteLoading";
import { isPageNavigation, NAVIGATION_FINISH, NAVIGATION_START } from "@/lib/dashboard/navigation-progress";

const SHOW_DELAY = 110;
const FINISH_TIMEOUT = 12_000;
const STREAMING_PLACEHOLDER = "[data-route-loading]:not([data-navigation-placeholder] *)";

// These routes await critical server data before committing. Show their
// pending UI outside Suspense so it never holds a ready route in fallback.
function publicPlaceholder(path: string) {
  if (path === "/products") return { kind: "list", label: "در حال بارگذاری محصولات…" } as const;
  if (path === "/needs") return { kind: "list", label: "در حال بارگذاری نیازها…" } as const;
  if (/^\/hamrahi\/[^/]+$/.test(path)) return { kind: "detail", label: "در حال بارگذاری جزئیات همراهی…" } as const;
  return null;
}

export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = pathname + (search ? `?${search}` : "");
  const route = useRef(current);
  const finish = useRef<() => void>(() => {});
  const [visiblePath, setVisiblePath] = useState<string | null>(null);
  const [retryHref, setRetryHref] = useState<string | null>(null);

  useEffect(() => {
    if (route.current === current) return;
    route.current = current;
    finish.current();
  }, [current]);

  useEffect(() => {
    let show: number | undefined;
    let expire: number | undefined;
    let target: string | undefined;
    let pendingBoundary: MutationObserver | undefined;
    let location = new URL(window.location.href);

    function clear() {
      pendingBoundary?.disconnect();
      pendingBoundary = undefined;
      window.clearTimeout(show);
      window.clearTimeout(expire);
      show = undefined;
      expire = undefined;
      target = undefined;
      location = new URL(window.location.href);
    }

    function end() {
      clear();
      setVisiblePath(null);
      setRetryHref(null);
    }

    function start(href: string) {
      const destination = new URL(href, location);
      if (!isPageNavigation(location, destination) || target === destination.href) return;
      pendingBoundary?.disconnect();
      pendingBoundary = undefined;
      target = destination.href;
      setRetryHref(null);
      window.clearTimeout(show);
      window.clearTimeout(expire);
      setVisiblePath((path) => path ? destination.pathname : null);
      show = window.setTimeout(() => setVisiblePath(destination.pathname), SHOW_DELAY);
      expire = window.setTimeout(() => {
        setRetryHref(destination.pathname + destination.search + destination.hash);
      }, FINISH_TIMEOUT);
    }

    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute("download") ||
          (anchor.target && anchor.target !== "_self") || anchor.relList.contains("external")) return;
      location = new URL(window.location.href);
      start(anchor.href);
    }

    function onBackForward() {
      start(window.location.href);
    }

    function onStart(event: Event) {
      const href: unknown = (event as CustomEvent).detail;
      if (typeof href === "string") start(href);
    }

    function onCommit() {
      if (!target || !document.querySelector(STREAMING_PLACEHOLDER)) {
        end();
        return;
      }
      pendingBoundary?.disconnect();
      pendingBoundary = new MutationObserver(() => {
        if (!document.querySelector(STREAMING_PLACEHOLDER)) end();
      });
      pendingBoundary.observe(document.body, { childList: true, subtree: true });
    }

    finish.current = onCommit;
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onBackForward);
    window.addEventListener("offline", end);
    window.addEventListener("pagehide", end);
    window.addEventListener(NAVIGATION_FINISH, end);
    window.addEventListener(NAVIGATION_START, onStart);
    return () => {
      clear();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onBackForward);
      window.removeEventListener("offline", end);
      window.removeEventListener("pagehide", end);
      window.removeEventListener(NAVIGATION_FINISH, end);
      window.removeEventListener(NAVIGATION_START, onStart);
    };
  }, []);

  const placeholder = visiblePath ? publicPlaceholder(visiblePath) : null;
  return visiblePath ? (
    <>
    <div data-navigation-progress role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[1000] h-[3px] overflow-hidden bg-violet-200">
      <span className="sr-only">در حال باز کردن صفحه…</span>
      <div className="h-full w-full bg-violet-700 motion-safe:animate-pulse" />
    </div>
    {placeholder ? (
      <div data-navigation-placeholder className="pointer-events-none fixed inset-x-0 bottom-0 top-20 z-[990] overflow-hidden bg-white/95">
        <RouteLoading {...placeholder} />
      </div>
    ) : null}
    {retryHref ? (
      <aside data-navigation-delay role="alert" dir="rtl" className="fixed inset-x-4 bottom-4 z-[1001] mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-white p-4 text-sm text-slate-900 shadow-xl">
        <span>باز کردن صفحه بیش از حد معمول طول کشیده است.</span>
        <a href={retryHref} className="rounded-lg bg-violet-700 px-3 py-2 font-bold text-white">تلاش دوباره</a>
      </aside>
    ) : null}
    </>
  ) : null;
}
