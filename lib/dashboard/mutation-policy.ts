export const DASHBOARD_MUTATION_EVENT = "ravaj:dashboard-mutation";

export const DASHBOARD_MUTATION_STORAGE_KEY = "ravaaj:dashboard-resource-changed";
export const DASHBOARD_SESSION_ENDED_KEY = "ravaaj:session-ended";

const owned = ["/api/me/products", "/api/me/needs", "/api/me/campaigns"];
const overview = "/api/me/overview";
const financial = ["/api/me/payments", "/api/me/wallet", "/api/me/wallet/card-to-card", "/api/me/campaign-tracking", "/api/me/nav-badges", overview];

export function dashboardMutationTargets(url: string) {
  const path = new URL(url, "http://dashboard.local").pathname;
  if (/^\/api\/me\/(workspaces|team-memberships?|team-members)(\/|$)/.test(path)) return ["*"];
  if (/^\/api\/(?:auth\/profile|me\/public-profile)(?:\/|$)/.test(path)) return [...owned, overview];
  if (/^\/api\/(products|needs|campaigns|hamrahi)(\/|$)/.test(path)) {
    return [...owned, overview, "/api/me/discussions", "/api/me/interactions", "/api/me/campaign-tracking"];
  }
  if (/^\/api\/(interactions|launch-reminders)(\/|$)|^\/api\/people\/[^/]+\/follow$/.test(path)) {
    return ["/api/me/interactions", "/api/me/followed-people", overview];
  }
  if (path === "/api/me/need-refund-requests") return ["/api/me/support"];
  if (path === "/api/me/notifications") return [overview];
  if (/^\/api\/payments(?:\/|$)/.test(path)) return [...financial, "/api/me/interactions"];
  if (/^\/api\/(?:me\/)?(?:wallet|payments)(?:\/|$)/.test(path)
    || /^\/api\/me\/revenue\/promotions(?:\/|$)/.test(path)) {
    return financial;
  }
  if (/^\/api\/me\/(shortcuts|referrals|support)(\/|$)/.test(path)) {
    return [path.split("/").slice(0, 4).join("/")];
  }
  return [];
}

export function publishDashboardMutation(input: string) {
  if (typeof window === "undefined") return;
  const pathname = new URL(input, window.location.origin).pathname;
  const logout = pathname === "/api/auth/logout";
  const targets = dashboardMutationTargets(pathname);
  if (!logout && !targets.length) return;

  window.dispatchEvent(new CustomEvent(DASHBOARD_MUTATION_EVENT, { detail: logout ? ["logout"] : targets }));
  try {
    const key = logout ? DASHBOARD_SESSION_ENDED_KEY : DASHBOARD_MUTATION_STORAGE_KEY;
    // Resource paths carry no record identifiers or payment details.
    window.localStorage.setItem(key, JSON.stringify({ targets, time: Date.now() }));
  } catch {
    // The in-document event still works when storage is unavailable.
  }
}

export function notifyDashboardMutation(input: string, method: string, response: Response, accepted = true) {
  if (method === "GET" || method === "HEAD") return;
  // A server error can follow a committed write. Recheck its affected resources.
  const uncertain = response.status >= 500 && new URL(input, "http://dashboard.local").pathname !== "/api/auth/logout";
  if ((response.ok && accepted) || uncertain) publishDashboardMutation(input);
}
