import { randomUUID } from "node:crypto";
import { redis } from "@/lib/redis";
import { MAKER_SYNC_INTERVAL_SECONDS, runThrottledMakerSync, type MakerSyncStore } from "./maker-sync-policy";

const prefix = `rawag:maker-notifications:${process.env.VERCEL_ENV ?? "local"}`;
const key = (userId: string, suffix: string) => `${prefix}:${userId}:${suffix}`;
const store: MakerSyncStore = {
  lastSuccess: async (userId) => {
    const value = await redis.get(key(userId, "completed"));
    const parsed = value === null ? NaN : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  },
  claim: async (userId, token) => (await redis.set(key(userId, "lease"), token, "EX", 180, "NX")) === "OK",
  complete: async (userId, at) => { await redis.set(key(userId, "completed"), String(at), "EX", MAKER_SYNC_INTERVAL_SECONDS); },
  release: async (userId, token) => {
    await redis.eval("if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end", 1, key(userId, "lease"), token);
  },
};

export function syncMakerNotifications(userId: string) {
  return runThrottledMakerSync(userId, store, async () => {
    const { drainNotificationDispatch } = await import("./worker");
    return (await drainNotificationDispatch({ maxJobs: 4, runtimeMs: 1_500 })).processed;
  }, randomUUID());
}
