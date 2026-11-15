import assert from "node:assert/strict";
import test from "node:test";
import { readBatches } from "./read-batches";

test("bounded keyset batches preserve rows when many timestamps are equal", async () => {
  const rows = Array.from({ length: 255 }, (_, id) => ({ id: String(id).padStart(4, "0"), createdAt: new Date("2026-11-15") })).reverse();
  let calls = 0;
  const result = await readBatches(async (after, limit) => { calls++; assert.equal(limit, 100); return rows.filter((row) => !after || row.id < after.id).slice(0, limit); });
  assert.deepEqual(result, rows); assert.equal(calls, 3);
});

test("a non-advancing backend cannot make an infinite read loop", async () => {
  const row = { id: "same", createdAt: new Date() };
  await assert.rejects(readBatches(async () => Array(100).fill(row)), /non-progressing/);
});
