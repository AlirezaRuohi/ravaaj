"use client";

const pendingDashboardRequests = new Map<string, Promise<unknown>>();

export class DashboardRequestError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "DashboardRequestError";
    this.status = status;
    this.payload = payload;
  }
}

type DashboardRequestOptions = {
  timeoutMs?: number;
  dedupe?: boolean;
};

export function fetchDashboardJson<T>(
  input: string,
  init: RequestInit = {},
  options: DashboardRequestOptions = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const shouldDedupe = method === "GET" && options.dedupe !== false;
  const requestKey = `${method}:${input}`;
  const existing = shouldDedupe ? pendingDashboardRequests.get(requestKey) : undefined;
  if (existing) return existing as Promise<T>;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);

  const request = fetch(input, {
    credentials: "include",
    cache: method === "GET" ? "no-store" : init.cache,
    ...init,
    signal: controller.signal,
  })
    .then(async (response) => {
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message =
          typeof (payload as { message?: unknown }).message === "string"
            ? (payload as { message: string }).message
            : "بارگذاری اطلاعات انجام نشد.";
        throw new DashboardRequestError(message, response.status, payload);
      }
      return payload as T;
    })
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new DashboardRequestError("زمان دریافت اطلاعات تمام شد. دوباره تلاش کن.", 408, null);
      }
      throw error;
    })
    .finally(() => {
      window.clearTimeout(timeout);
      if (pendingDashboardRequests.get(requestKey) === request) {
        pendingDashboardRequests.delete(requestKey);
      }
    });

  if (shouldDedupe) pendingDashboardRequests.set(requestKey, request);
  return request;
}
