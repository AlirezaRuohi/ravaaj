import assert from "node:assert/strict";
import test from "node:test";
import { LIST_SEARCH_DELAY_MS, startListRequest } from "./list-request";

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test("rapid typing sends only the final query after the quiet interval", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const requested: string[] = [];
  const committed: string[] = [];
  const start = (query: string) => startListRequest({
    delayMs: LIST_SEARCH_DELAY_MS,
    request: async () => { requested.push(query); return query; },
    onStart: () => {}, onSuccess: (value) => committed.push(value),
    onError: () => assert.fail("unexpected error"), onSettled: () => {},
  });
  let stop = start("ر");
  context.mock.timers.tick(100);
  stop(); stop = start("رو");
  context.mock.timers.tick(100);
  stop(); stop = start("رواج");
  context.mock.timers.tick(LIST_SEARCH_DELAY_MS - 1);
  assert.deepEqual(requested, []);
  context.mock.timers.tick(1); await settle();
  assert.deepEqual(requested, ["رواج"]);
  assert.deepEqual(committed, ["رواج"]);
  stop();
});

test("cleanup prevents initial requests and aborts reads already in flight", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let signal: AbortSignal | undefined;
  let finish!: (value: string) => void;
  const effects: string[] = [];
  const start = () => startListRequest({
    request: (currentSignal) => {
      signal = currentSignal;
      return new Promise<string>((resolve) => { finish = resolve; });
    },
    onStart: () => effects.push("start"), onSuccess: () => effects.push("commit"),
    onError: () => effects.push("error"), onSettled: () => effects.push("settle"),
  });
  start()(); context.mock.timers.tick(0);
  assert.deepEqual(effects, []);
  const stop = start(); context.mock.timers.tick(0);
  assert.equal(signal?.aborted, false);
  stop(); assert.equal(signal?.aborted, true);
  // Decoding can finish after abort, even when a transport ignores its signal.
  finish("stale response"); await settle();
  assert.deepEqual(effects, ["start"]);
});

test("late failures cannot replace the latest response or clear its loading state", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let fail!: (error: Error) => void;
  const results: string[] = [];
  const callbacks = {
    onStart: () => {}, onSuccess: (value: string) => results.push(value),
    onError: () => results.push("error"), onSettled: () => results.push("settled"),
  };
  const stop = startListRequest({ ...callbacks, request: () => new Promise<string>((_, reject) => { fail = reject; }) });
  context.mock.timers.tick(0); stop();
  startListRequest({ ...callbacks, request: async () => "latest" });
  context.mock.timers.tick(0); await settle();
  fail(new Error("old transport failed")); await settle();
  assert.deepEqual(results, ["latest", "settled"]);
});

test("current failures remain visible and a following request can recover", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const results: string[] = [];
  const callbacks = {
    onStart: () => {}, onSuccess: (value: string) => results.push(value),
    onError: (error: unknown) => results.push((error as Error).message),
    onSettled: () => results.push("settled"),
  };
  startListRequest({ ...callbacks, request: async (): Promise<string> => { throw new Error("offline"); } });
  context.mock.timers.tick(0); await settle();
  startListRequest({ ...callbacks, request: async () => "recovered" });
  context.mock.timers.tick(0); await settle();
  assert.deepEqual(results, ["offline", "settled", "recovered", "settled"]);
});
