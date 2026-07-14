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
// All mounted instances subscribe, so a refresh() anywhere (e.g. changing the
// avatar in settings) updates every consumer live — including the site header.
let cache: CurrentUser | null | undefined;
let inflight: Promise<CurrentUser | null> | null = null;
const listeners = new Set<(u: CurrentUser | null) => void>();

function setCache(u: CurrentUser | null) {
  cache = u;
  listeners.forEach((notify) => notify(u));
}

function load(force = false): Promise<CurrentUser | null> {
  const cached = cache;
  if (!force && cached !== undefined) return Promise.resolve(cached);
  if (!force && inflight) return inflight;
  const promise = fetch("/api/auth/me", { credentials: "include" })
    .then((r) => r.json())
    .then((d): CurrentUser | null => {
      const u = (d.user ?? null) as CurrentUser | null;
      setCache(u);
      inflight = null;
      return u;
    })
    .catch((): CurrentUser | null => {
      setCache(null);
      inflight = null;
      return null;
    });
  inflight = promise;
  return promise;
}

export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(cache ?? null);
  const [loading, setLoading] = useState(cache === undefined);

  useEffect(() => {
    listeners.add(setUser);
    const cancelLoad = scheduleEffectTask(async () => {
      await load();
      setLoading(false);
    });
    return () => {
      cancelLoad();
      listeners.delete(setUser);
    };
  }, []);

  return {
    user,
    loading,
    refresh: () => load(true),
  };
}
