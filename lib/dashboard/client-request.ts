"use client";

import { notifyDashboardMutation } from "./mutation-policy";

const pendingDashboardRequests = new Map<string, Promise<unknown>>();

export class DashboardRequestError extends Error {
  status: number;
  payload: unknown;
  code: string | null;
  fieldErrors: Record<string, string>;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "DashboardRequestError";
    this.status = status;
    this.payload = payload;
    const details = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    this.code = typeof details.code === "string" ? details.code : null;
    this.fieldErrors = details.fieldErrors && typeof details.fieldErrors === "object" && !Array.isArray(details.fieldErrors)
      ? Object.fromEntries(Object.entries(details.fieldErrors).filter((item): item is [string, string] => typeof item[1] === "string"))
      : {};
  }
}

type DashboardRequestOptions = {
  timeoutMs?: number;
  dedupe?: boolean;
  requireOk?: boolean;
};

export function fetchDashboardJson<T>(
  input: string,
  init: RequestInit = {},
  options: DashboardRequestOptions = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const shouldDedupe = method === "GET" && options.dedupe !== false && !init.signal;
  const requestKey = `${method}:${input}`;
  const existing = shouldDedupe ? pendingDashboardRequests.get(requestKey) : undefined;
  if (existing) return existing as Promise<T>;

  const controller = new AbortController();
  const abort = () => controller.abort(init.signal?.reason);
  if (init.signal?.aborted) abort();
  else init.signal?.addEventListener("abort", abort, { once: true });
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);

  const request = fetch(input, {
    credentials: "include",
    cache: method === "GET" ? "no-store" : init.cache,
    ...init,
    signal: controller.signal,
  })
    .then(async (response) => {
      const payload = await response.json().catch(() => null);
      const details = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
      notifyDashboardMutation(input, method, response, details.ok !== false);
      if (!response.ok || (options.requireOk === true && details.ok === false)) {
        const message = typeof details.message === "string" && details.message.trim() ? details.message
          : typeof details.error === "string" && details.error.trim() ? details.error
          : method === "GET" ? "دریافت اطلاعات انجام نشد." : "انجام عملیات ناموفق بود.";
        throw new DashboardRequestError(message, response.status, payload);
      }
      return payload as T;
    })
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new DashboardRequestError("زمان درخواست تمام شد. دوباره تلاش کن.", 408, null);
      }
      if (error instanceof DashboardRequestError) throw error;
      if (error instanceof TypeError) {
        throw new DashboardRequestError("ارتباط با سرور برقرار نشد. اتصال را بررسی کن.", 0, null);
      }
      throw error;
    })
    .finally(() => {
      window.clearTimeout(timeout);
      init.signal?.removeEventListener("abort", abort);
      if (pendingDashboardRequests.get(requestKey) === request) {
        pendingDashboardRequests.delete(requestKey);
      }
    });

  if (shouldDedupe) pendingDashboardRequests.set(requestKey, request);
  return request;
}

export async function dashboardFetch(input: string, init: RequestInit = {}) {
  const response = await globalThis.fetch(input, init);
  notifyDashboardMutation(input, (init.method ?? "GET").toUpperCase(), response);
  return response;
}
