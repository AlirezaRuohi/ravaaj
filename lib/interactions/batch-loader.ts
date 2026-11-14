import type { EntityType, InteractionType } from "@/lib/hooks/useEntityInteraction";

export const MAX_INTERACTION_BATCH = 40;
export type InteractionSnapshot = {
  loggedIn: boolean;
  state: Record<InteractionType, boolean>;
  counts: Record<InteractionType, number>;
};
type Entry = {
  slug: string;
  promise: Promise<InteractionSnapshot>;
  resolve: (value: InteractionSnapshot) => void;
  reject: (error: unknown) => void;
};

// Only unresolved reads are shared. Never retain viewer state across sessions,
// mutations, navigation or retries, and never share an individual hook's abort.
export function createInteractionLoader(fetcher: typeof fetch = (...args) => fetch(...args)) {
  const inFlight = new Map<string, Entry>();
  const queued = new Map<EntityType, Entry[]>();
  let scheduled = false;

  async function requestBatch(entityType: EntityType, entries: Entry[]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetcher("/api/interactions/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({ entityType, slugs: entries.map((entry) => entry.slug) }),
      });
      if (!response.ok) throw new Error("Interaction state unavailable");
      const data = await response.json();
      for (const entry of entries) {
        const snapshot = data.items?.[entry.slug];
        if (typeof data.loggedIn !== "boolean" || !snapshot?.state || !snapshot?.counts) {
          entry.reject(new Error("Incomplete interaction state"));
        } else entry.resolve({ ...snapshot, loggedIn: data.loggedIn });
      }
    } catch (error) {
      for (const entry of entries) entry.reject(error);
    } finally {
      clearTimeout(timeout);
      for (const entry of entries) inFlight.delete(`${entityType}:${entry.slug}`);
    }
  }

  function flush() {
    scheduled = false;
    const groups = [...queued];
    queued.clear();
    for (const [entityType, entries] of groups) {
      for (let index = 0; index < entries.length; index += MAX_INTERACTION_BATCH) {
        void requestBatch(entityType, entries.slice(index, index + MAX_INTERACTION_BATCH));
      }
    }
  }

  return function load(entityType: EntityType, slug: string, signal?: AbortSignal): Promise<InteractionSnapshot> {
    if (signal?.aborted) return Promise.reject(new Error("Interaction read aborted"));
    const key = `${entityType}:${slug}`;
    let entry = inFlight.get(key);
    if (!entry) {
      let resolve!: Entry["resolve"];
      let reject!: Entry["reject"];
      const promise = new Promise<InteractionSnapshot>((yes, no) => { resolve = yes; reject = no; });
      entry = { slug, promise, resolve, reject };
      inFlight.set(key, entry);
      queued.set(entityType, [...(queued.get(entityType) ?? []), entry]);
      if (!scheduled) { scheduled = true; setTimeout(flush, 0); }
    }
    if (!signal) return entry.promise;
    const shared = entry.promise;
    return new Promise((resolve, reject) => {
      const abort = () => reject(new Error("Interaction read aborted"));
      signal.addEventListener("abort", abort, { once: true });
      void shared.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    });
  };
}

export const loadInteractionSnapshot = createInteractionLoader();
