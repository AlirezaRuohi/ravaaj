"use client";

import { useCallback, useEffect, useState } from "react";
import { readProductAnalyticsContext } from "@/lib/product-analytics/browser";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export type InteractionType = "save" | "support" | "follow" | "vote";
export type EntityType = "product" | "need" | "campaign";
type State = Record<InteractionType, boolean>;
type Counts = Record<InteractionType, number>;

const PENDING_KEY = "ravaj_pending_interact";
const EMPTY_STATE: State = { save: false, support: false, follow: false, vote: false };
const EMPTY_COUNTS: Counts = { save: 0, support: 0, follow: 0, vote: 0 };

type InitOptions = {
  state?: Partial<State>;
  counts?: Counts;
  loggedIn?: boolean;
  // اگر مقدار اولیه از سرور/صفحه آمده باشد، نیازی به fetch هنگام mount نیست (حذف تأخیر/پرش)
  skipFetch?: boolean;
};

export function useEntityInteraction(entityType: EntityType, slug: string, init?: InitOptions) {
  const skipFetch = init?.skipFetch ?? false;
  const [state, setState] = useState<State>(() => ({ ...EMPTY_STATE, ...init?.state }));
  const [counts, setCounts] = useState<Counts>(() => init?.counts ?? EMPTY_COUNTS);
  const [countsReady, setCountsReady] = useState(() => Boolean(init?.counts));
  const [pending, setPending] = useState<InteractionType | "">("");
  const [needLogin, setNeedLogin] = useState(false);
  const [loggedIn, setLoggedIn] = useState(init?.loggedIn ?? false);

  const toggle = useCallback(
    async (type: InteractionType) => {
      setPending(type);
      setNeedLogin(false);
      try {
        const res = await fetch("/api/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            entityType,
            slug,
            type,
            desiredState: !state[type],
            requestId: crypto.randomUUID(),
            analyticsContext: readProductAnalyticsContext(),
          }),
        });
        if (res.status === 401) {
          try {
            localStorage.setItem(PENDING_KEY, JSON.stringify({ entityType, slug, type }));
          } catch {}
          setNeedLogin(true);
          const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
          window.location.assign(`/auth2?next=${encodeURIComponent(next)}`);
          return;
        }
        const data = await res.json();
        if (res.ok) {
          setState((s) => ({ ...s, [type]: data.active }));
          if (data.counts) {
            setCounts(data.counts);
            setCountsReady(true);
          }
        }
      } finally {
        setPending("");
      }
    },
    [entityType, slug, state],
  );

  useEffect(() => {
    let active = true;
    // اگر مقدار اولیه از سرور آمده، fetch هنگام mount لازم نیست؛ همان لحظه درست رندر می‌شود
    if (!skipFetch) {
      fetch(`/api/interactions?entityType=${entityType}&slug=${encodeURIComponent(slug)}`, { credentials: "include" })
        .then((r) => r.json())
        .then((d) => {
          if (!active) return;
          if (d.state) setState(d.state);
          if (d.counts) {
            setCounts(d.counts);
            setCountsReady(true);
          }
          setLoggedIn(Boolean(d.loggedIn));
        })
        .catch(() => {});
    }

    // apply a pending intent saved before the user logged in
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (raw) {
        const intent = JSON.parse(raw) as { entityType: EntityType; slug: string; type: InteractionType };
        if (intent.entityType === entityType && intent.slug === slug) {
          localStorage.removeItem(PENDING_KEY);
          scheduleEffectTask(() => toggle(intent.type));
        }
      }
    } catch {}

    return () => {
      active = false;
    };
  }, [entityType, skipFetch, slug, toggle]);

  return { state, counts, countsReady, pending, needLogin, loggedIn, toggle };
}
