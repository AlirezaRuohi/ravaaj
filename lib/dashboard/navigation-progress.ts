export const NAVIGATION_FINISH = "ravaaj:navigation-finish";
export const NAVIGATION_START = "ravaaj:navigation-start";

export function isPageNavigation(current: URL, target: URL) {
  if (target.origin !== current.origin || /^\/(api|_next)(\/|$)/.test(target.pathname)) return false;
  if (current.pathname === "/me" && target.pathname === "/me" &&
      current.searchParams.get("workspace") === target.searchParams.get("workspace")) return false;
  return current.pathname !== target.pathname || current.search !== target.search;
}

export function clientDashboardDestination(current: URL, target: URL) {
  if (current.origin !== target.origin) return null;
  const trustedPublic = /^\/(products|needs|hamrahi|services)(\/|$)/.test(target.pathname);
  const trustedDashboard = target.pathname === "/me" || /^\/me\/(workspaces|products)(\/|$)/.test(target.pathname);
  const sameWorkspace = current.searchParams.get("workspace") === target.searchParams.get("workspace");
  return trustedPublic || (trustedDashboard && sameWorkspace) ? target.pathname + target.search + target.hash : null;
}
