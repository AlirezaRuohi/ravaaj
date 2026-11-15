import assert from "node:assert/strict";
import test from "node:test";
import { clearRequestMemo, requestMemo, withRequestMemo } from "./request-memo";

test("concurrent reads share work only inside the same request and viewer", async () => {
  let reads = 0;
  const load = requestMemo(async (slug: string, viewer: string) => { reads++; return { slug, viewer }; });
  await Promise.all(["first", "second"].map(() => withRequestMemo(async () => {
    const [a, b, owner] = await Promise.all([load("p", "guest"), load("p", "guest"), load("p", "owner")]);
    assert.equal(a, b); assert.notEqual(a, owner);
  })));
  assert.equal(reads, 4);
});

test("a committed mutation clears request reads, including an older pending result", async () => {
  let finish!: (value: number) => void;
  let reads = 0;
  const load = requestMemo(async () => ++reads === 1 ? new Promise<number>((resolve) => { finish = resolve; }) : 2);
  await withRequestMemo(async () => {
    const old = load(); await Promise.resolve();
    clearRequestMemo();
    assert.equal(await load(), 2);
    finish(1); assert.equal(await old, 1);
    assert.equal(await load(), 2);
  });
});

test("a failed request cannot poison a later request", async () => {
  let reads = 0;
  const load = requestMemo(async () => { if (++reads === 1) throw new Error("database down"); return "recovered"; });
  await assert.rejects(withRequestMemo(() => load()), /database down/);
  assert.equal(await withRequestMemo(() => load()), "recovered");
});
