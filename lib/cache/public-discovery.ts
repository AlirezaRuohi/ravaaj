import { createHash } from "node:crypto";
import { dangerouslyDeleteByTag, getCache } from "@vercel/functions";
import { createPublicDiscoveryCache, discoveryTag, type DiscoveryKind } from "./public-discovery-core";

// Hobby teams share cache storage across projects. Include the project, exact
// deployment and environment so Preview databases and future DTO versions never mix.
const namespace = ["ravaaj-public-v1", process.env.VERCEL_PROJECT_ID ?? "rawag", process.env.VERCEL_ENV ?? "local", process.env.VERCEL_URL ?? "local"].join(":");
const tagScope = createHash("sha256").update(namespace).digest("hex").slice(0, 24);
const scopedTag = (tag: string) => `${tagScope}:${tag}`;
export const publicDiscoveryTag = (kind: DiscoveryKind) => scopedTag(discoveryTag(kind));
const runtime = getCache({ namespace, keyHashFunction: (key) => createHash("sha256").update(key).digest("hex") });
const backend = {
  get: runtime.get,
  set: (key: string, value: unknown, options: { ttl: number; tags: string[] }) =>
    runtime.set(key, value, { ...options, tags: options.tags.map(scopedTag) }),
  expireTag: async (tags: string[]) => {
    // Include the existing public product API's CDN response, not just the
    // regional data snapshots. Private/session responses carry no shared tags.
    const scoped = tags.map(scopedTag);
    await Promise.all([runtime.expireTag(scoped), dangerouslyDeleteByTag(scoped)]);
  },
};
let lastWarning = 0;
const cache = createPublicDiscoveryCache(backend, Date.now, (error) => {
  if (Date.now() - lastWarning < 60_000) return;
  lastWarning = Date.now();
  console.warn("[public-discovery:cache] unavailable; using database", { message: error instanceof Error ? error.message : String(error) });
});

export function readPublicDiscovery<T>(key: string, kind: DiscoveryKind, load: () => Promise<T>): Promise<T> {
  if (process.env.VERCEL !== "1") return load();
  return cache.read(key, kind, load);
}

export function mutatePublicDiscovery<T>(kinds: DiscoveryKind[], write: () => Promise<T>, changed?: (result: T) => boolean): Promise<T> {
  if (process.env.VERCEL !== "1") return write();
  return cache.mutate(kinds, write, changed);
}
