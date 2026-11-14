export type DiscoveryKind = "product" | "need" | "campaign";
export type DiscoveryCacheBackend = {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, options: { ttl: number; tags: string[] }): Promise<void>;
  expireTag(tags: string[]): Promise<void>;
};

export const PUBLIC_DISCOVERY_TTL_SECONDS = 60;
export const discoveryTag = (kind: DiscoveryKind) => `ravaaj:public-discovery:v1:${kind}`;

// The backend stores public DTOs only. Session/viewer state must be applied after
// this boundary. In-flight promises coalesce work; they are not a value cache.
export function createPublicDiscoveryCache(
  backend: DiscoveryCacheBackend,
  now = Date.now,
  warn: (error: unknown) => void = () => {},
) {
  const pending = new Map<string, Promise<unknown>>();
  const generations: Record<DiscoveryKind, number> = { product: 0, need: 0, campaign: 0 };

  async function read<T>(key: string, kind: DiscoveryKind, load: () => Promise<T>): Promise<T> {
    key = `${kind}:${key}`;
    const pendingKey = `${kind}:${generations[kind]}:${key}`;
    const existing = pending.get(pendingKey);
    if (existing) return structuredClone(await existing) as T;
    const generation = generations[kind];
    const task = (async () => {
      try {
        const entry = await backend.get(key) as { version?: number; expiresAt?: number; value?: T } | null;
        if (entry?.version === 1 && typeof entry.expiresAt === "number" && entry.expiresAt > now()) {
          return entry.value as T;
        }
      } catch (error) { warn(error); }
      const value = await load(); // A failed query never becomes a cached empty result.
      if (generation === generations[kind]) {
        try {
          await backend.set(key, {
            version: 1, expiresAt: now() + PUBLIC_DISCOVERY_TTL_SECONDS * 1_000, value,
          }, { ttl: PUBLIC_DISCOVERY_TTL_SECONDS, tags: [discoveryTag(kind)] });
        } catch (error) { warn(error); }
      }
      return value;
    })();
    pending.set(pendingKey, task);
    try { return structuredClone(await task); }
    finally { if (pending.get(pendingKey) === task) pending.delete(pendingKey); }
  }

  async function invalidate(kinds: DiscoveryKind[]) {
    const unique = [...new Set(kinds)];
    if (!unique.length) return;
    for (const kind of unique) generations[kind]++;
    try { await backend.expireTag(unique.map(discoveryTag)); }
    catch (error) { warn(error); } // A cache outage must not undo a committed write.
  }

  async function mutate<T>(kinds: DiscoveryKind[], write: () => Promise<T>, changed: (result: T) => boolean = () => true): Promise<T> {
    const result = await write(); // Includes transaction commit; never invalidate from inside it.
    const failed = result === false || (result && typeof result === "object" && "ok" in result && result.ok === false);
    const unchanged = result && typeof result === "object" && (
      ("pendingReview" in result && result.pendingReview === true)
      || ("duplicate" in result && result.duplicate === true)
    );
    if (!failed && !unchanged && changed(result)) await invalidate(kinds);
    return result;
  }

  return { read, invalidate, mutate };
}
