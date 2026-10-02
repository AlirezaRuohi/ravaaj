"use client";

import { useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export type CurrentUser = {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  role: "maker" | "explorer" | "both" | null;
  phone: string | null;
  maskedPhone: string;
  city: string | null;
  address: string | null;
  postalCode: string | null;
  bio: string | null;
  avatar: string | null;
  plusBadge: boolean;
  credit: number;
  profileCompleted: boolean;
  profileCompletion: number;
  createdAt: string;
  lastLoginAt: string | null;
};

// یک Snapshot و یک درخواست مشترک برای تمام مصرف‌کننده‌های صفحه. این کار جلوی
// چندین درخواست هم‌زمان /api/auth/me در هدر، سایدبار و پنل حساب را می‌گیرد.
let cache: CurrentUser | null | undefined;
let inflight: Promise<CurrentUser | null> | null = null;
let lastAutomaticRefreshAt = 0;
let browserObserverUsers = 0;
let removeBrowserObservers: (() => void) | null = null;
const listeners = new Set<(user: CurrentUser | null) => void>();
const AUTOMATIC_REFRESH_GAP_MS = 10_000;
const CURRENT_USER_TIMEOUT_MS = 10_000;

function setCache(user: CurrentUser | null) {
  cache = user;
  listeners.forEach((notify) => notify(user));
}

function load(force = false): Promise<CurrentUser | null> {
  if (inflight) return inflight;
  if (!force && cache !== undefined) return Promise.resolve(cache);

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), CURRENT_USER_TIMEOUT_MS);

  const promise = fetch("/api/auth/me", {
    credentials: "include",
    cache: "no-store",
    headers: { "Cache-Control": "no-cache" },
    signal: controller.signal,
  })
    .then(async (response) => {
      if (response.status === 401) {
        setCache(null);
        return null;
      }
      if (!response.ok) throw new Error("current-user request failed");
      const data = await response.json();
      const user = (data.user ?? null) as CurrentUser | null;
      setCache(user);
      return user;
    })
    .catch((): CurrentUser | null => {
      // خطای شبکه یا timeout نباید Snapshot معتبر قبلی را پاک کند. اگر هنوز
      // Snapshot نداریم، UI پس از پایان timeout آزاد می‌شود و null برمی‌گردد.
      return cache ?? null;
    })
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

export function useCurrentUser(initialUser?: CurrentUser | null) {
  const initialSnapshot = cache !== undefined ? cache : initialUser;
  const [user, setUser] = useState<CurrentUser | null>(initialSnapshot ?? null);
  const [loading, setLoading] = useState(initialSnapshot === undefined);

  useEffect(() => {
    listeners.add(setUser);
    const releaseBrowserObservers = retainBrowserObservers();
    const cancelLoad = scheduleEffectTask(() => {
      // صفحه‌های عمومی می‌توانند Snapshot معتبر نشست را از سرور تحویل بدهند.
      // این باعث می‌شود هدر از همان نخستین رندر کاربر واردشده را بشناسد و
      // برای نمایش اولیه به fetch مرورگر وابسته نباشد.
      if (cache === undefined && initialUser !== undefined) setCache(initialUser);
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
