export type DashboardSnapshot<T> = Readonly<{ data?: T; error?: unknown; updatedAt?: number }>;
export const EMPTY_SNAPSHOT: DashboardSnapshot<never> = Object.freeze({});

type Loader = (signal: AbortSignal) => Promise<unknown>;
type Entry = {
  snapshot: DashboardSnapshot<unknown>;
  listeners: Set<() => void>;
  request?: { controller: AbortController; promise: Promise<unknown> };
  cancel?: ReturnType<typeof setTimeout>;
  loader?: Loader;
  staleTime?: number;
  touched: number;
  invalidated: boolean;
};

export class DashboardResourceStore {
  private entries = new Map<string, Entry>();
  private revoked: unknown = null;

  constructor(private readonly now = Date.now) {}

  snapshot<T>(key: string): DashboardSnapshot<T> {
    return (this.entries.get(key)?.snapshot ?? EMPTY_SNAPSHOT) as DashboardSnapshot<T>;
  }

  private entry(key: string): Entry {
    const now = this.now();
    for (const [name, item] of this.entries) {
      if (!item.listeners.size && now - item.touched > 300_000) {
        this.abort(item);
        this.entries.delete(name);
      }
    }
    let item = this.entries.get(key);
    if (!item) {
      if (this.entries.size >= 40) {
        const oldest = [...this.entries].filter(([, value]) => !value.listeners.size).sort((a, b) => a[1].touched - b[1].touched)[0];
        if (oldest) {
          this.abort(oldest[1]);
          this.entries.delete(oldest[0]);
        }
      }
      item = { snapshot: this.revoked ? { error: this.revoked } : EMPTY_SNAPSHOT, touched: now, listeners: new Set(), invalidated: false };
      this.entries.set(key, item);
    }
    item.touched = now;
    return item;
  }

  private publish(item: Entry, snapshot: DashboardSnapshot<unknown>) {
    item.snapshot = snapshot;
    for (const listener of item.listeners) listener();
  }

  private abort(item: Entry) {
    clearTimeout(item.cancel);
    item.request?.controller.abort();
    item.request = undefined;
  }

  subscribe(key: string, listener: () => void) {
    const item = this.entry(key);
    clearTimeout(item.cancel);
    item.listeners.add(listener);
    return () => {
      item.listeners.delete(listener);
      if (item.listeners.size) return;
      if (item.invalidated) this.publish(item, EMPTY_SNAPSHOT);
      item.cancel = setTimeout(() => this.abort(item), 150);
    };
  }

  read(key: string, loader: Loader, staleTime: number, force = false): Promise<unknown> {
    if (this.revoked) return Promise.reject(this.revoked);
    const item = this.entry(key);
    item.loader = loader;
    item.staleTime = staleTime;
    if (item.request) return item.request.promise;
    if (!force && item.snapshot.updatedAt !== undefined && this.now() - item.snapshot.updatedAt < staleTime) {
      return Promise.resolve(item.snapshot.data);
    }
    const controller = new AbortController();
    const promise = Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return loader(controller.signal);
    }).then(data => {
      if (item.request?.controller !== controller) return;
      item.invalidated = false;
      this.publish(item, { data, updatedAt: this.now() });
    }).catch(error => {
      if (item.request?.controller !== controller) return;
      const status = (error as { status?: number } | null)?.status;
      if (status === 401) this.clear(error, true);
      else if (status === 403) this.clear(error);
      else this.publish(item, { ...(!item.invalidated ? item.snapshot : {}), updatedAt: undefined, error });
      throw error;
    }).finally(() => {
      if (item.request?.controller === controller) item.request = undefined;
    });
    item.request = { controller, promise };
    return promise;
  }

  revalidateStale() {
    for (const [key, item] of this.entries) {
      if (!item.listeners.size || !item.loader || item.staleTime === undefined) continue;
      void this.read(key, item.loader, item.staleTime).catch(() => {});
    }
  }

  invalidate(matches: (key: string) => boolean) {
    for (const [key, item] of this.entries) {
      if (!matches(key)) continue;
      this.abort(item);
      item.invalidated = true;
      this.publish(item, item.listeners.size ? { ...item.snapshot, updatedAt: undefined } : EMPTY_SNAPSHOT);
      if (item.listeners.size && item.loader && item.staleTime !== undefined) {
        void this.read(key, item.loader, item.staleTime, true).catch(() => {});
      }
    }
  }

  clear(error?: unknown, revoke = false) {
    if (revoke) this.revoked = error;
    for (const item of this.entries.values()) {
      this.abort(item);
      this.publish(item, error ? { error } : EMPTY_SNAPSHOT);
    }
  }
}
