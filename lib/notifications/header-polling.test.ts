import assert from "node:assert/strict";
import test from "node:test";
import { startHeaderNotificationPolling } from "./header-polling";

function fixture() {
  const browser = new EventTarget();
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" as DocumentVisibilityState });
  const timeouts = new Map<number, () => void>();
  const intervals = new Map<number, () => void>();
  let id = 0;
  let time = 0;
  const windowTarget = Object.assign(browser, {
    setTimeout: ((callback: () => void) => { timeouts.set(++id, callback); return id; }) as Window["setTimeout"],
    clearTimeout: (key: number) => { timeouts.delete(key); },
    setInterval: ((callback: () => void) => { intervals.set(++id, callback); return id; }) as Window["setInterval"],
    clearInterval: (key: number) => { intervals.delete(key); },
  });
  return {
    windowTarget, documentTarget: page, now: () => time,
    advance: (ms: number) => { time += ms; },
    initial: () => { for (const callback of timeouts.values()) callback(); timeouts.clear(); },
    tick: () => { for (const callback of intervals.values()) callback(); },
    timers: () => timeouts.size + intervals.size,
  };
}
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test("guests create no requests, listeners or timers, including outside a browser", () => {
  startHeaderNotificationPolling({ enabled: false, load: async () => assert.fail("guest request") })();
  const f = fixture();
  const stop = startHeaderNotificationPolling({ ...f, enabled: false, load: async () => assert.fail("guest request") });
  assert.equal(f.timers(), 0);
  stop();
});

test("hidden tabs stay idle and focus/visibility events share the one-minute throttle", async () => {
  const f = fixture();
  let calls = 0;
  f.documentTarget.visibilityState = "hidden";
  const stop = startHeaderNotificationPolling({ ...f, enabled: true, load: async () => { calls++; } });
  f.initial(); f.tick(); await settle();
  assert.equal(calls, 0);
  f.documentTarget.visibilityState = "visible";
  f.documentTarget.dispatchEvent(new Event("visibilitychange"));
  f.windowTarget.dispatchEvent(new Event("focus"));
  await settle();
  assert.equal(calls, 1);
  f.tick(); await settle(); assert.equal(calls, 1);
  f.advance(60_000); f.tick(); await settle(); assert.equal(calls, 2);
  f.documentTarget.visibilityState = "hidden";
  f.advance(60_000); f.tick(); await settle(); assert.equal(calls, 2);
  stop();
  assert.equal(f.timers(), 0);
  f.documentTarget.visibilityState = "visible";
  f.windowTarget.dispatchEvent(new Event("focus"));
  await settle(); assert.equal(calls, 2);
});

test("mutations refresh immediately and coalesce while a request is in flight", async () => {
  const f = fixture();
  let finish: (() => void) | undefined;
  let signal: AbortSignal | undefined;
  let calls = 0;
  const stop = startHeaderNotificationPolling({ ...f, enabled: true, load: async (currentSignal) => {
    calls++; signal = currentSignal;
    if (calls === 1) await new Promise<void>((resolve) => { finish = resolve; });
  } });
  f.initial(); await settle();
  f.advance(60_000); f.tick();
  f.windowTarget.dispatchEvent(new Event("ravaj:notifications-changed"));
  f.windowTarget.dispatchEvent(new Event("ravaj:notifications-changed"));
  assert.equal(calls, 1);
  finish?.(); await settle(); assert.equal(calls, 2);
  f.windowTarget.dispatchEvent(new Event("ravaj:notifications-changed"));
  await settle(); assert.equal(calls, 3);
  stop(); assert.equal(signal?.aborted, true);
});

test("cleanup prevents an initial request and failed requests can retry next minute", async () => {
  const f = fixture();
  let calls = 0;
  const start = () => startHeaderNotificationPolling({ ...f, enabled: true, load: async () => { calls++; throw new Error("offline"); } });
  start()(); f.initial(); await settle(); assert.equal(calls, 0);
  const stop = start(); f.initial(); await settle(); assert.equal(calls, 1);
  f.advance(60_000); f.tick(); await settle(); assert.equal(calls, 2);
  stop();
});
