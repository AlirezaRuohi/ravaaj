"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readProductAnalyticsContext } from "@/lib/product-analytics/browser";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export type InteractionType = "save" | "support" | "follow" | "vote";
export type EntityType = "product" | "need" | "campaign";
type State = Record<InteractionType, boolean>;
type Counts = Record<InteractionType, number>;
type InteractionLoadStatus = "loading" | "ready" | "error";

const PENDING_KEY = "ravaj_pending_interact";
const EMPTY_STATE: State = { save: false, support: false, follow: false, vote: false };
const EMPTY_COUNTS: Counts = { save: 0, support: 0, follow: 0, vote: 0 };

type InitOptions = {
  state?: Partial<State>;
  counts?: Counts;
  loggedIn?: boolean;
  // Only skip the first request when BOTH identity and interaction state are known.
  skipFetch?: boolean;
};

export function useEntityInteraction(entityType: EntityType, slug: string, init?: InitOptions) {
  const seededState = init?.state;
  const seededLoggedIn = init?.loggedIn;
  const hasSeededAuth = Boolean(init?.skipFetch && seededState && typeof seededLoggedIn === "boolean");
  const [state, setState] = useState<State>(() => ({ ...EMPTY_STATE, ...seededState }));
  const [counts, setCounts] = useState<Counts>(() => init?.counts ?? EMPTY_COUNTS);
  const [countsReady, setCountsReady] = useState(() => Boolean(init?.counts));
  const [pending, setPending] = useState<InteractionType | "">("");
  const [needLogin, setNeedLogin] = useState(false);
  // loggedIn=false alone is NOT evidence that the server has resolved auth.
  const [loggedIn, setLoggedIn] = useState(seededLoggedIn ?? false);
  const [status, setStatus] = useState<InteractionLoadStatus>(hasSeededAuth ? "ready" : "loading");
  const [retryKey, setRetryKey] = useState(0);
  const latestRequestByType = useRef<Partial<Record<InteractionType, string>>>({});

  const retry = useCallback(() => {
    setStatus("loading");
    setRetryKey((key) => key + 1);
  }, []);

  const toggle = useCallback(
    async (type: InteractionType): Promise<boolean | undefined> => {
      // Do not act on a fabricated "guest" or a stale interaction state during loading.
      if (status !== "ready" || pending !== "") return undefined;
      const requestId = crypto.randomUUID();
      const desiredState = !state[type];
      latestRequestByType.current[type] = requestId;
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
            desiredState,
            requestId,
            analyticsContext: readProductAnalyticsContext(entityType === "product" ? { productSlug: slug } : undefined),
          }),
        });
        // Only the authenticated server endpoint may decide whether login is required.
        if (res.status === 401) {
          try {
            localStorage.setItem(PENDING_KEY, JSON.stringify({ entityType, slug, type }));
          } catch {}
          setNeedLogin(true);
          const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
          window.location.assign(`/auth2?next=${encodeURIComponent(next)}`);
          return undefined;
        }
        if (!res.ok || latestRequestByType.current[type] !== requestId) return undefined;
        const data = await res.json();
        const active = Boolean(data.active);
        setState((previous) => ({ ...previous, [type]: active }));
        if (data.counts) {
          setCounts(data.counts);
          setCountsReady(true);
        }
        return active;
      } catch {
        return undefined;
      } finally {
        if (latestRequestByType.current[type] === requestId) setPending("");
      }
    },
    [entityType, pending, slug, state, status],
  );

  // When async parent data arrives after hydration, apply its resolved session
  // instead of preserving the initial logged-out placeholder indefinitely.
  useEffect(() => {
    if (!hasSeededAuth) return;
    return scheduleEffectTask(() => {
      setState({ ...EMPTY_STATE, ...seededState });
      setLoggedIn(Boolean(seededLoggedIn));
      setStatus("ready");
    });
  }, [hasSeededAuth, seededLoggedIn, seededState]);

  useEffect(() => {
    if (hasSeededAuth) return;
    let active = true;
    const controller = new AbortController();
    fetch(`/api/interactions?entityType=${entityType}&slug=${encodeURIComponent(slug)}`, {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Interaction state unavailable");
        const data = await response.json();
        if (typeof data.loggedIn !== "boolean" || !data.state) throw new Error("Incomplete interaction state");
        return data;
      })
      .then((data) => {
        if (!active) return;
        setState({ ...EMPTY_STATE, ...data.state });
        if (data.counts) {
          setCounts(data.counts);
          setCountsReady(true);
        }
        setLoggedIn(data.loggedIn);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [entityType, hasSeededAuth, retryKey, slug]);

  // Never consume or replay a remembered intent until an authenticated session
  // and its actual interaction state are both confirmed.
  useEffect(() => {
    if (status !== "ready" || !loggedIn) return;
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (raw) {
        const intent = JSON.parse(raw) as { entityType: EntityType; slug: string; type: InteractionType };
        if (intent.entityType === entityType && intent.slug === slug) {
          localStorage.removeItem(PENDING_KEY);
          scheduleEffectTask(() => void toggle(intent.type));
        }
      }
    } catch {}
  }, [entityType, loggedIn, slug, status, toggle]);

  return { state, counts, countsReady, pending, needLogin, loggedIn, status, retry, interactionReady: status === "ready", toggle };
}
