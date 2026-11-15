import { AsyncLocalStorage } from "node:async_hooks";
import { cache } from "react";
import { encodeSnapshot } from "./codec";

type Store = Map<symbol, Map<string, Promise<unknown>>>;
const scope = new AsyncLocalStorage<Store>();
const reactStore = cache((): Store => new Map());

/** API requests use AsyncLocalStorage; server renders use React's request scope. */
export function withRequestMemo<T>(run: () => T): T {
  return scope.getStore() ? run() : scope.run(new Map(), run);
}

export function clearRequestMemo() {
  (scope.getStore() ?? reactStore()).clear();
}

export function requestMemo<Args extends unknown[], T>(load: (...args: Args) => Promise<T>) {
  const token = Symbol();
  return (...args: Args): Promise<T> => {
    const store = scope.getStore() ?? reactStore();
    let entries = store.get(token);
    if (!entries) { entries = new Map(); store.set(token, entries); }
    const key = encodeSnapshot(args);
    let pending = entries.get(key) as Promise<T> | undefined;
    if (!pending) {
      pending = Promise.resolve().then(() => load(...args));
      entries.set(key, pending);
    }
    return pending;
  };
}
