"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardRequestError, fetchDashboardJson } from "./client-request";
import { DASHBOARD_MUTATION_EVENT, DASHBOARD_MUTATION_STORAGE_KEY, DASHBOARD_SESSION_ENDED_KEY } from "./mutation-policy";
import { DashboardResourceStore, EMPTY_SNAPSHOT } from "./resource-store";

const Context = createContext<{ store: DashboardResourceStore; userId: string } | null>(null);
const serverSnapshot = () => EMPTY_SNAPSHOT;

export function DashboardDataProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const workspace = useSearchParams().get("workspace")?.trim() ?? "";
  const key = JSON.stringify([userId, workspace]);
  return <DashboardScope key={key} userId={userId}>{children}</DashboardScope>;
}

function DashboardScope({ children, userId }: { children: ReactNode; userId: string }) {
  const [store] = useState(() => new DashboardResourceStore());
  const context = useMemo(() => ({ store, userId }), [store, userId]);
  useEffect(() => {
    const revoke = () => store.clear(new DashboardRequestError("نشست پایان یافته است.", 401, null), true);
    const invalidate = (targets: unknown) => {
      if (!Array.isArray(targets)) return;
      if (targets.includes("logout")) revoke();
      else store.invalidate(key => targets.includes("*") || targets.includes(key.split("?")[0]));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === DASHBOARD_SESSION_ENDED_KEY) revoke();
      if (event.key === DASHBOARD_MUTATION_STORAGE_KEY && event.newValue) {
        try { invalidate(JSON.parse(event.newValue).targets); } catch {}
      }
    };
    const mutate = (event: Event) => invalidate((event as CustomEvent).detail);
    const focus = () => {
      if (document.visibilityState === "visible") store.revalidateStale();
    };
    const hide = (event: PageTransitionEvent) => { if (event.persisted) store.clear(); };
    const show = (event: PageTransitionEvent) => { if (event.persisted) focus(); };
    window.addEventListener(DASHBOARD_MUTATION_EVENT, mutate);
    window.addEventListener("focus", focus);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    return () => {
      window.removeEventListener(DASHBOARD_MUTATION_EVENT, mutate);
      window.removeEventListener("focus", focus);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      store.clear();
    };
  }, [store]);
  return <Context.Provider value={context}>{children}</Context.Provider>;
}

export function useDashboardResource<T>(path: string, staleTime = 30_000, workspaceId?: string, enabled = true) {
  const shared = useContext(Context);
  const [standalone] = useState(() => new DashboardResourceStore());
  const store = shared?.store ?? standalone;
  const userId = shared?.userId;
  const key = useMemo(() => {
    const url = new URL(path, "http://dashboard.local");
    if (workspaceId) url.searchParams.set("workspaceId", workspaceId);
    url.searchParams.sort();
    return url.pathname + url.search;
  }, [path, workspaceId]);
  const subscribe = useCallback((listener: () => void) => enabled ? store.subscribe(key, listener) : () => {}, [enabled, key, store]);
  const snapshot = useSyncExternalStore(subscribe, () => enabled ? store.snapshot<T>(key) : EMPTY_SNAPSHOT, serverSnapshot);
  const loader = useCallback(async (signal: AbortSignal) => {
    const data = await fetchDashboardJson<T & { loggedIn?: boolean; workspaceId?: string; degraded?: boolean }>(
      key, { signal, headers: userId ? { "x-ravaaj-dashboard-viewer": userId } : undefined }, { dedupe: false, requireOk: true, timeoutMs: 12_000 },
    );
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new DashboardRequestError("پاسخ سرور معتبر نیست.", 502, null);
    if (data.loggedIn === false) throw new DashboardRequestError("نشست معتبر نیست.", 401, null);
    if (workspaceId && data.workspaceId !== workspaceId) throw new DashboardRequestError("پاسخ با هویت انتخاب‌شده هم‌خوان نیست.", 403, null);
    if (path === "/api/me/overview" && data.degraded) throw new DashboardRequestError("نمای کلی کامل دریافت نشد.", 503, null);
    return data as T;
  }, [key, path, userId, workspaceId]);
  useEffect(() => {
    if (enabled) void store.read(key, loader, staleTime).catch(() => {});
  }, [enabled, store, key, loader, staleTime]);
  const reload = useCallback(() => store.read(key, loader, staleTime, true).catch(() => {}), [store, key, loader, staleTime]);
  return { ...snapshot, loading: enabled && snapshot.data === undefined && !snapshot.error, errorMessage: snapshot.error instanceof Error ? snapshot.error.message : "", reload };
}

export function useDashboardResourceState<T, Raw>(
  path: string, initial: T, decode: (raw: Raw) => T, staleTime?: number, workspaceId?: string,
) {
  const resource = useDashboardResource<Raw>(path, staleTime, workspaceId);
  const source = resource.data;
  const decoded = useMemo(() => source === undefined ? initial : decode(source), [decode, initial, source]);
  const [edit, setEdit] = useState<{ source: Raw; value: T }>();
  const value = edit && edit.source === source ? edit.value : decoded;
  const setValue = (action: T | ((current: T) => T)) => {
    if (source === undefined) return;
    setEdit(previous => {
      const current = previous?.source === source ? previous.value : decoded;
      const next = typeof action === "function" ? (action as (current: T) => T)(current) : action;
      return Object.is(next, current) ? previous : { source, value: next };
    });
  };
  return { ...resource, value, setValue };
}
