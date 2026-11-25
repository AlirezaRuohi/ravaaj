import { NAVIGATION_START } from "@/lib/dashboard/navigation-progress";

export function onRouterTransitionStart(href: string) {
  window.dispatchEvent(new CustomEvent(NAVIGATION_START, { detail: href }));
}
