import { revalidateTag, unstable_cache } from "next/cache";
import { decodeSnapshot, encodeSnapshot } from "./codec";
import { clearRequestMemo, requestMemo, withRequestMemo } from "./request-memo";

export const PUBLIC_DISCOVERY_TAG = "public-discovery-v1";
export const MAX_PUBLIC_SNAPSHOT_BYTES = 1024 * 1024;
class UncacheableSnapshot extends Error {
  constructor(readonly value: unknown) { super("public-snapshot-too-large"); }
}

function outsideNextCache(error: unknown) {
  return error instanceof Error && /incrementalCache missing|static generation store missing|work store missing/i.test(error.message);
}

/** Only call with public data; viewer/owner/authorization reads stay outside. */
export function publicReadCache<Args extends unknown[], T>(name: string, load: (...args: Args) => Promise<T>, seconds = 30, tags: string[] = [PUBLIC_DISCOVERY_TAG]) {
  const cached = unstable_cache(async (key: string) => {
    const value = await load(...decodeSnapshot<Args>(key));
    const encoded = encodeSnapshot(value);
    if (Buffer.byteLength(encoded, "utf8") > MAX_PUBLIC_SNAPSHOT_BYTES) throw new UncacheableSnapshot(value);
    return encoded;
  },
    [PUBLIC_DISCOVERY_TAG, name], { revalidate: seconds, tags });
  return requestMemo(async (...args: Args): Promise<T> => {
    try { return decodeSnapshot<T>(await cached(encodeSnapshot(args))); }
    catch (error) {
      if (error instanceof UncacheableSnapshot) return error.value as T;
      // CLI tools and isolated tests have no Next incremental cache. A loader
      // failure is never converted into an empty or successful cached response.
      if (!outsideNextCache(error)) throw error;
      return load(...args);
    }
  });
}

export function invalidatePublicDiscovery() {
  clearRequestMemo();
  try { revalidateTag(PUBLIC_DISCOVERY_TAG, { expire: 0 }); }
  catch (error) { if (!outsideNextCache(error)) throw error; }
}

/** Run after committed writes; 4xx rejections do not evict public data. */
export function withPublicDiscoveryMutation<T extends Response>(run: () => Promise<T>): Promise<T> {
  return withRequestMemo(async () => {
    try {
      const response = await run();
      if (response.ok || response.status >= 500) invalidatePublicDiscovery();
      return response;
    } catch (error) {
      invalidatePublicDiscovery();
      throw error;
    }
  });
}
