export const MAKER_SYNC_INTERVAL_SECONDS = 5 * 60;
export type MakerSyncStore = {
  lastSuccess(userId: string): Promise<number | null>;
  claim(userId: string, token: string): Promise<boolean>;
  complete(userId: string, at: number): Promise<void>;
  release(userId: string, token: string): Promise<void>;
};

export async function runThrottledMakerSync(
  userId: string,
  store: MakerSyncStore,
  sync: (userId: string) => Promise<number>,
  token: string,
  now = Date.now,
) {
  const recent = async () => {
    const previous = await store.lastSuccess(userId);
    return previous !== null && now() - previous < MAKER_SYNC_INTERVAL_SECONDS * 1_000;
  };
  if (await recent()) return { status: "recent" as const, created: 0 };
  if (!(await store.claim(userId, token))) return { status: "running" as const, created: 0 };
  try {
    if (await recent()) return { status: "recent" as const, created: 0 };
    const created = await sync(userId);
    await store.complete(userId, now());
    return { status: "synced" as const, created };
  } finally {
    await store.release(userId, token);
  }
}
