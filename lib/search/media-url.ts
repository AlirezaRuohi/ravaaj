const MEDIA_KEYS = ["url", "src", "imageUrl", "image", "coverImage", "cover", "posterUrl"] as const;
const MAX_MEDIA_NESTING = 12;

/**
 * Resolve the first image URL from legacy media metadata without recursing
 * into missing values or cyclic/deep structures.
 */
export function firstMediaUrl(value: unknown): string | null {
  const visited = new WeakSet<object>();

  function visit(candidate: unknown, depth: number): string | null {
    if (typeof candidate === "string") return candidate.trim() || null;
    if (candidate === null || typeof candidate !== "object" || depth >= MAX_MEDIA_NESTING) {
      return null;
    }
    if (visited.has(candidate)) return null;
    visited.add(candidate);

    if (Array.isArray(candidate)) {
      for (const item of candidate) {
        const url = visit(item, depth + 1);
        if (url) return url;
      }
      return null;
    }

    const record = candidate as Record<string, unknown>;
    for (const key of MEDIA_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
      const url = visit(record[key], depth + 1);
      if (url) return url;
    }
    return null;
  }

  return visit(value, 0);
}
