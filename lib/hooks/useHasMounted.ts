"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Hydration-safe client readiness flag without a mount effect or an extra
 * synchronous setState. The server snapshot stays false and React switches to
 * the client snapshot after hydration.
 */
export function useHasMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
