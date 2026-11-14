"use client";

type Options = { request: typeof fetch; changed: () => void; now?: () => number };

export function createMakerActivitySync({ request, changed, now = Date.now }: Options) {
  let nextAttempt = 0;
  let pending: Promise<void> | null = null;
  let generation = 0;
  const sync = () => {
    if (pending) return pending;
    if (now() < nextAttempt) return Promise.resolve();
    const current = generation;
    nextAttempt = now() + 30_000;
    const task = (async () => {
      try {
        const response = await request("/api/me/notifications/sync", {
          method: "POST", credentials: "include", cache: "no-store",
        });
        if (!response.ok) return;
        const result = await response.json() as { ok?: boolean; created?: number };
        if (current !== generation || result.ok !== true) return;
        nextAttempt = now() + 5 * 60_000;
        if ((result.created ?? 0) > 0) changed();
      } catch { /* Inbox reads stay available when reconciliation is unavailable. */ }
    })();
    pending = task;
    void task.finally(() => { if (pending === task) pending = null; });
    return task;
  };
  return { sync, reset: () => { generation++; nextAttempt = 0; pending = null; } };
}

const activity = createMakerActivitySync({
  request: (...args) => fetch(...args),
  changed: () => window.dispatchEvent(new Event("ravaj:notifications-changed")),
});
export function syncMakerNotificationActivity() {
  if (typeof document === "undefined" || document.visibilityState !== "visible") return Promise.resolve();
  return activity.sync();
}
export const resetMakerNotificationActivity = activity.reset;
