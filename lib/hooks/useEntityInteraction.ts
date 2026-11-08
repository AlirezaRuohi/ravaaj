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

  const [actionError, setActionError] = useState("");
  const [failedType, setFailedType] = useState<InteractionType | "">("");
  // An early click waits for the real session and server interaction state.
  // The Promise resolves only after the actual write, so callers can refresh
  // counts/rankings only on successful writes.
  const queuedActionRef = useRef<{
    type: InteractionType;
    desiredState: boolean;
    resolve: (value: boolean | undefined) => void;
  } | null>(null);
  const actionInFlightRef = useRef(false);
  const hasLocalMutationRef = useRef(false);

  const executeToggle = useCallback(
    async (type: InteractionType, intendedState?: boolean): Promise<boolean | undefined> => {
      const requestId = crypto.randomUUID();
      latestRequestByType.current[type] = requestId;
      const desiredState = intendedState ?? !state[type];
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
        // A confirmed write-side 401, never a client-side guess, requires login.
        if (res.status === 401) {
          try {
            localStorage.setItem(PENDING_KEY, JSON.stringify({ entityType, slug, type, desiredState }));
          } catch {}
          setNeedLogin(true);
          const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
          window.location.assign(`/auth2?next=${encodeURIComponent(next)}`);
          return undefined;
        }
        if (!res.ok) {
          setActionError("ثبت انجام نشد؛ دوباره تلاش کنید.");
          setFailedType(type);
          return undefined;
        }
        const data = await res.json();
        if (typeof data.active !== "boolean" || latestRequestByType.current[type] !== requestId) {
          setActionError("نتیجه ثبت مشخص نیست؛ دوباره تلاش کنید.");
          setFailedType(type);
          return undefined;
        }
        hasLocalMutationRef.current = true;
        setLoggedIn(true);
        setState((previous) => ({ ...previous, [type]: data.active }));
        if (data.counts) {
          setCounts(data.counts);
          setCountsReady(true);
        }
        return data.active;
      } catch {
        setActionError("ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید.");
        setFailedType(type);
        return undefined;
      } finally {
        actionInFlightRef.current = false;
        setPending("");
      }
    },
    [entityType, slug, state],
  );

  const toggle = useCallback(
    (type: InteractionType): Promise<boolean | undefined> => {
      // Block duplicate clicks synchronously, even before React updates the UI.
      if (actionInFlightRef.current) return Promise.resolve(undefined);
      actionInFlightRef.current = true;
      latestRequestByType.current[type] = "";
      setPending(type);
      setActionError("");
      setFailedType("");

      if (status === "ready") return executeToggle(type);
      if (status === "error") retry();

      // Remain visibly pending while the initial session/interaction GET resolves.
      // Do not send a guessed desiredState or redirect before a server 401.
      return new Promise<boolean | undefined>((resolve) => {
        queuedActionRef.current = { type, desiredState: !state[type], resolve };
      });
    },
    [executeToggle, retry, state, status],
  );

  useEffect(() => {
    if (status !== "ready") return;
    // Deferring outside the effect lets the freshly resolved state propagate
    // before the write computes desiredState, preventing accidental un-support.
    return scheduleEffectTask(() => {
      const queued = queuedActionRef.current;
      if (!queued) return;
      queuedActionRef.current = null;
      void executeToggle(queued.type, queued.desiredState).then(queued.resolve);
    });
  }, [executeToggle, status]);

  useEffect(() => {
    if (status !== "error") return;
    return scheduleEffectTask(() => {
      const queued = queuedActionRef.current;
      if (!queued) return;
      queuedActionRef.current = null;
      actionInFlightRef.current = false;
      setActionError("وضعیت حساب دریافت نشد؛ دوباره تلاش کنید.");
      setFailedType(queued.type);
      setPending("");
      queued.resolve(undefined);
    });
  }, [status]);

  // When async parent data arrives after hydration, apply its resolved session
  // instead of preserving the initial logged-out placeholder indefinitely.
  useEffect(() => {
    if (!hasSeededAuth) return;
    return scheduleEffectTask(() => {
      if (hasLocalMutationRef.current) return;
      setState({ ...EMPTY_STATE, ...seededState });
      setLoggedIn(Boolean(seededLoggedIn));
      setStatus("ready");
    });
  }, [hasSeededAuth, seededLoggedIn, seededState]);

  useEffect(() => {
    if (hasSeededAuth) return;
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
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
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [entityType, hasSeededAuth, retryKey, slug]);

  // Never consume or replay a remembered intent until an authenticated session
  // and its actual interaction state are both confirmed.
  useEffect(() => {
    if (status !== "ready" || !loggedIn || actionInFlightRef.current) return;
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      if (raw) {
        const intent = JSON.parse(raw) as { entityType: EntityType; slug: string; type: InteractionType; desiredState?: boolean };
        if (intent.entityType === entityType && intent.slug === slug) {
          localStorage.removeItem(PENDING_KEY);
          // If this account already has the requested state, do not flip it off.
          const desired = typeof intent.desiredState === "boolean" ? intent.desiredState : true;
          if (state[intent.type] !== desired) scheduleEffectTask(() => void toggle(intent.type));
        }
      }
    } catch {}
  }, [entityType, loggedIn, pending, slug, state, status, toggle]);

  return { state, counts, countsReady, pending, needLogin, loggedIn, status, retry, actionError, failedType, interactionReady: status === "ready", toggle };
}
