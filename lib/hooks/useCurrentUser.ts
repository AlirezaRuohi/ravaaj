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
  bio: string | null;
  avatar: string | null;
  credit: number;
  profileCompleted: boolean;
  profileCompletion: number;
  createdAt: string;
  lastLoginAt: string | null;
};

// Shared across all components on a page so we only hit /api/auth/me once.
// All mounted instances subscribe, so a refresh() anywhere updates every
// consumer live — including the site header and account dashboard.
let cache: CurrentUser | null | undefined;
let inflight: Promise<CurrentUser | null> | null = null;
const listeners = new Set<(u: CurrentUser | null) => void>();

function setCache(u: CurrentUser | null) {
  cache = u;
  listeners.forEach((notify) => notify(u));
}

function load(force = false): Promise<CurrentUser | null> {
  if (inflight) return inflight;
  const cached = cache;
  if (!force && cached !== undefined) return Promise.resolve(cached);

  const promise = fetch("/api/auth/me", {
    credentials: "include",
    cache: "no-store",
    headers: { "Cache-Control": "no-cache" },
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("current-user request failed");
      return response.json();
    })
    .then((data): CurrentUser | null => {
      const user = (data.user ?? null) as CurrentUser | null;
      setCache(user);
      return user;
    })
    .catch((): CurrentUser | null => {
      // روی خطای موقت شبکه، کاربر لاگ‌اوت‌شده نمایش داده نشود. فقط وقتی هنوز
      // هیچ Snapshot معتبری نداریم مقدار null ثبت می‌کنیم.
      if (cache === undefined) setCache(null);
      return cache ?? null;
    })
    .finally(() => {
      inflight = null;
    });

  inflight = promise;
  return promise;
}

export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(cache ?? null);
  const [loading, setLoading] = useState(cache === undefined);

  useEffect(() => {
    listeners.add(setUser);

    const refreshFromServer = () => {
      void load(true).finally(() => setLoading(false));
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshFromServer();
    };

    // حتی اگر Cache مشترک از قبل مقدار داشته باشد، mount یک صفحه جدید باید
    // Snapshot تازه بگیرد تا تغییر اعتبار توسط ادمین بلافاصله دیده شود.
    const cancelLoad = scheduleEffectTask(refreshFromServer);
    window.addEventListener("focus", refreshFromServer);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelLoad();
      window.removeEventListener("focus", refreshFromServer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      listeners.delete(setUser);
    };
  }, []);

  return {
    user,
    loading,
    refresh: () => load(true),
  };
}
