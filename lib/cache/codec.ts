// Encode every node so user JSON cannot collide with a Date/Map marker.
export function encodeSnapshot(value: unknown): string {
  function node(value: unknown): unknown {
    if (value === undefined) return ["undefined"];
    if (typeof value === "number" && !Number.isFinite(value)) return ["number", String(value)];
    if (typeof value === "bigint") return ["bigint", String(value)];
    if (value instanceof Date) return ["date", value.toISOString()];
    if (value instanceof Map) return ["map", [...value].map(([key, item]) => [node(key), node(item)])];
    if (value instanceof Set) return ["set", [...value].map(node)];
    if (Array.isArray(value)) return ["array", value.map(node)];
    if (value && typeof value === "object") return ["object", Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, node(item)])];
    return ["value", value];
  }
  return JSON.stringify(node(value));
}

export function decodeSnapshot<T>(encoded: string): T {
  function node(value: [string, unknown]): unknown {
    const [kind, payload] = value;
    if (kind === "undefined") return undefined;
    if (kind === "bigint") return BigInt(payload as string);
    if (kind === "number") return Number(payload);
    if (kind === "date") return new Date(payload as string);
    if (kind === "map") return new Map((payload as [[string, unknown], [string, unknown]][]).map(([key, item]) => [node(key), node(item)]));
    if (kind === "set") return new Set((payload as [string, unknown][]).map(node));
    if (kind === "array") return (payload as [string, unknown][]).map(node);
    if (kind === "object") return Object.fromEntries((payload as [string, [string, unknown]][]).map(([key, item]) => [key, node(item)]));
    return payload;
  }
  return node(JSON.parse(encoded)) as T;
}
