import type { MouseEvent } from "react";
import { clientDashboardDestination, NAVIGATION_START } from "./navigation-progress";

export function navigateDashboardTab(event: MouseEvent<HTMLAnchorElement>, href: string) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.currentTarget;
  if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
  const current = new URL(window.location.href);
  const target = new URL(href, current);
  if (current.pathname !== "/me" || target.pathname !== "/me" || target.origin !== current.origin) return;
  if (current.searchParams.get("workspace") !== target.searchParams.get("workspace")) return;

  event.preventDefault();
  pushDashboardUrl(target);
}

export function dashboardViewUrl(current: URL, view: string, extraQuery?: string) {
  const target = new URL("/me", current);
  if (view !== "for-me") target.searchParams.set("view", view);
  const workspace = current.searchParams.get("workspace");
  if (workspace) target.searchParams.set("workspace", workspace);
  new URLSearchParams(extraQuery).forEach((value, key) => target.searchParams.set(key, value));
  return target;
}

export function goToDashboardView(view: string, extraQuery?: string) {
  const target = dashboardViewUrl(new URL(window.location.href), view, extraQuery);
  pushDashboardUrl(target);
}

export function updateDashboardQuery(params: Record<string, string | null>, replace = false) {
  const target = new URL(window.location.href);
  for (const [key, value] of Object.entries(params)) {
    if (value === null) target.searchParams.delete(key);
    else target.searchParams.set(key, value);
  }
  pushDashboardUrl(target, replace);
}

function pushDashboardUrl(target: URL, replace = false) {
  const current = new URL(window.location.href);
  if (target.href === current.href) return;
  if (target.searchParams.get("workspace") !== current.searchParams.get("workspace")) {
    window.location.assign(target.href);
    return;
  }

  (window as Window & { __ravajSkipScrollPop?: boolean }).__ravajSkipScrollPop = true;
  const method = replace ? "replaceState" : "pushState";
  window.history[method](null, "", target.pathname + target.search + target.hash);
  window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
  if (!replace) window.scrollTo(0, 0);
}

export function navigateDashboardDestination(href: string, push: (path: string) => void) {
  const current = new URL(window.location.href);
  const target = new URL(href, current);
  const clientPath = clientDashboardDestination(current, target);
  if (clientPath) {
    if (target.href === current.href) return;
    window.dispatchEvent(new CustomEvent(NAVIGATION_START, { detail: clientPath }));
    push(clientPath);
  } else {
    window.location.assign(target.href);
  }
}
