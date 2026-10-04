"use client";

import { useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export type HeaderUser = {
  name: string | null;
  avatar: string | null;
  plusBadge: boolean;
};

type StoredHeaderUserSnapshot = {
  version: 1;
  cachedAt: number;
  user: HeaderUser;
};

const HEADER_USER_STORAGE_KEY = "ravaj_header_user_v1";
export const HEADER_USER_SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;
const AUTOMATIC_REFRESH_GAP_MS = 10_000;
const HEADER_USER_TIMEOUT_MS = 5_000;

let cache: HeaderUser | null | undefined;
let inflight: Promise<HeaderUser | null> | null = null;
let lastAutomaticRefreshAt = 0;
let browserObserverUsers = 0;
let removeBrowserObservers: (() => void) | null = null;
let cacheEpoch = 0;
const listeners = new Set<(user: HeaderUser | null) => void>();

function normalizeHeaderUser(value: unknown): HeaderUser | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<HeaderUser>;
  return {
    name: typeof candidate.name === "string" ? candidate.name : null,
    avatar: typeof candidate.avatar === "string" ? candidate.avatar : null,
    plusBadge: candidate.plusBadge === true,
  };
}

function readStoredSnapshot(): HeaderUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(HEADER_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredHeaderUserSnapshot>;
    const cachedAt = Number(parsed.cachedAt);
    const user = normalizeHeaderUser(parsed.user);
    if (parsed.version !== 1 || !Number.isFinite(cachedAt) || !user) {
      window.localStorage.removeItem(HEADER_USER_STORAGE_KEY);
      return null;
    }
    if (Date.now() - cachedAt >= HEADER_USER_SNAPSHOT_TTL_MS) {
      window.localStorage.removeItem(HEADER_USER_STORAGE_KEY);
      return null;
    }
    return user;
  } catch {
    window.localStorage.removeItem(HEADER_USER_STORAGE_KEY);
    return null;
  }
}

function persistSnapshot(user: HeaderUser | null) {
  if (typeof window === "undefined") return;
  try {
    if (!user) {
      window.localStorage.removeItem(HEADER_USER_STORAGE_KEY);
      return;
    }
    const payload: StoredHeaderUserSnapshot = {
      version: 1,
      cachedAt: Date.now(),
      user,
    };
    window.localStorage.setItem(HEADER_USER_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage can be disabled or quota-limited. Auth validation still works
    // through the server endpoint, so persistence remains a best-effort UX aid.
  }
}

function setCache(user: HeaderUser | null, persist = true) {
  cache = user;
  if (persist) persistSnapshot(user);
  listeners.forEach((notify) => notify(user));
}

export function primeHeaderUserSnapshot(user: HeaderUser | null) {
  const normalized = normalizeHeaderUser(user);
  if (!normalized) return;
  setCache(normalized);
}

export function clearHeaderUserSnapshot() {
  cacheEpoch += 1;
  lastAutomaticRefreshAt = 0;
  setCache(null);
}

function load(force = false): Promise<HeaderUser | null> {
  if (inflight) return inflight;
  if (!force && cache !== undefined) return Promise.resolve(cache);

  const requestEpoch = cacheEpoch;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), HEADER_USER_TIMEOUT_MS);

  const promise = fetch("/api/auth/header", {
    credentials: "include",
    cache: "no-store",
    headers: { "Cache-Control": "no-cache" },
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("header-user request failed");
      const data = await response.json() as { user?: unknown };
      const user = normalizeHeaderUser(data.user);
      if (requestEpoch === cacheEpoch) setCache(user);
      return user;
    })
    .catch((): HeaderUser | null => cache ?? null)
    .finally(() => {
      window.clearTimeout(timeout);
      inflight = null;
    });

  inflight = promise;
  return promise;
}

function loadAutomatically() {
  const now = Date.now();
  if (cache !== undefined && now - lastAutomaticRefreshAt < AUTOMATIC_REFRESH_GAP_MS) {
    return Promise.resolve(cache);
  }
  lastAutomaticRefreshAt = now;
  return load(true);
}

function retainBrowserObservers() {
  browserObserverUsers += 1;
  if (browserObserverUsers === 1) {
    const refreshWhenActive = () => {
      void loadAutomatically();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshWhenActive();
    };
    window.addEventListener("focus", refreshWhenActive);
    document.addEventListener("visibilitychange", onVisibilityChange);
    removeBrowserObservers = () => {
      window.removeEventListener("focus", refreshWhenActive);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }

  return () => {
    browserObserverUsers = Math.max(0, browserObserverUsers - 1);
    if (browserObserverUsers === 0) {
      removeBrowserObservers?.();
      removeBrowserObservers = null;
    }
  };
}

export function useHeaderUser(initialUser?: HeaderUser | null) {
  const initialSnapshot = cache !== undefined ? cache : initialUser;
  const [user, setUser] = useState<HeaderUser | null>(initialSnapshot ?? null);
  const [loading, setLoading] = useState(initialSnapshot === undefined);

  useEffect(() => {
    listeners.add(setUser);
    const releaseBrowserObservers = retainBrowserObservers();
    const cancelLoad = scheduleEffectTask(() => {
      if (cache === undefined && initialUser !== undefined) {
        setCache(initialUser ? normalizeHeaderUser(initialUser) : null);
      }

      if (cache === undefined && initialUser === undefined) {
        const stored = readStoredSnapshot();
        if (stored) {
          setCache(stored, false);
          setLoading(false);
        }
      }

      void loadAutomatically().finally(() => setLoading(false));
    });

    return () => {
      cancelLoad();
      releaseBrowserObservers();
      listeners.delete(setUser);
    };
  }, [initialUser]);

  return {
    user,
    loading,
    refresh: () => load(true),
  };
}
