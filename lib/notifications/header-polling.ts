type PollingOptions = {
  enabled: boolean;
  load: (signal: AbortSignal) => Promise<void>;
  intervalMs?: number;
  windowTarget?: Pick<Window, "addEventListener" | "removeEventListener" | "setInterval" | "clearInterval" | "setTimeout" | "clearTimeout">;
  documentTarget?: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
  now?: () => number;
};

// One visible, authenticated tab makes at most one background request per minute.
// Mutations can request a fresh snapshot immediately, without overlapping fetches.
export function startHeaderNotificationPolling({
  enabled,
  load,
  intervalMs = 60_000,
  windowTarget: providedWindow,
  documentTarget: providedDocument,
  now = Date.now,
}: PollingOptions) {
  if (!enabled) return () => {};
  const windowTarget = providedWindow ?? window;
  const documentTarget = providedDocument ?? document;

  const controller = new AbortController();
  let stopped = false;
  let inFlight = false;
  let refreshQueued = false;
  let lastStarted = -Infinity;

  const poll = (force = false) => {
    if (stopped || documentTarget.visibilityState !== "visible") return;
    if (inFlight) {
      if (force) refreshQueued = true;
      return;
    }
    if (!force && now() - lastStarted < intervalMs) return;
    lastStarted = now();
    inFlight = true;
    void Promise.resolve()
      .then(() => {
        if (!stopped) return load(controller.signal);
      })
      .catch(() => {})
      .finally(() => {
        inFlight = false;
        if (refreshQueued && !stopped) {
          refreshQueued = false;
          poll(true);
        }
      });
  };
  const refresh = () => poll();
  const changed = () => poll(true);
  const initial = windowTarget.setTimeout(refresh, 0);
  const interval = windowTarget.setInterval(refresh, intervalMs);
  windowTarget.addEventListener("focus", refresh);
  windowTarget.addEventListener("ravaj:notifications-changed", changed);
  documentTarget.addEventListener("visibilitychange", refresh);

  return () => {
    stopped = true;
    controller.abort();
    windowTarget.clearTimeout(initial);
    windowTarget.clearInterval(interval);
    windowTarget.removeEventListener("focus", refresh);
    windowTarget.removeEventListener("ravaj:notifications-changed", changed);
    documentTarget.removeEventListener("visibilitychange", refresh);
  };
}
