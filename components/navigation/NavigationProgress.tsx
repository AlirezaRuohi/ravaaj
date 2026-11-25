"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isPageNavigation, NAVIGATION_FINISH, NAVIGATION_START } from "@/lib/dashboard/navigation-progress";

const SHOW_DELAY = 110;
const FINISH_TIMEOUT = 12_000;

export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = pathname + (search ? `?${search}` : "");
  const route = useRef(current);
  const finish = useRef<() => void>(() => {});
  const [visible, setVisible] = useState(false);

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
      setVisible(false);
    }

    function start(href: string) {
      const destination = new URL(href, location);
      if (!isPageNavigation(location, destination) || target === destination.href) return;
      pendingBoundary?.disconnect();
      pendingBoundary = undefined;
      target = destination.href;
      window.clearTimeout(show);
      window.clearTimeout(expire);
      show = window.setTimeout(() => setVisible(true), SHOW_DELAY);
      expire = window.setTimeout(end, FINISH_TIMEOUT);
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
      if (!target || !document.querySelector("[data-route-loading]")) {
        end();
        return;
      }
      pendingBoundary?.disconnect();
      pendingBoundary = new MutationObserver(() => {
        if (!document.querySelector("[data-route-loading]")) end();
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

  return visible ? (
    <div data-navigation-progress role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[1000] h-[3px] overflow-hidden bg-violet-200">
      <span className="sr-only">در حال باز کردن صفحه…</span>
      <div className="h-full w-2/5 rounded-full bg-violet-700 motion-safe:animate-[navigation-progress_1.35s_ease-in-out_infinite]" />
    </div>
  ) : null;
}
