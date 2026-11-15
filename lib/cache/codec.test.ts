import assert from "node:assert/strict";
import test from "node:test";
import { decodeSnapshot, encodeSnapshot } from "./codec";

test("public snapshots preserve Dates, Maps, Sets, bigint and user JSON without marker collisions", () => {
  const input = { date: new Date("2026-11-15T12:00:00Z"), map: new Map([["محصول", { score: 4 }]]),
    set: new Set(["a", "b"]), large: BigInt("9007199254740993"), absent: undefined,
    user: { type: "date", value: ["map", "user text"] }, nan: NaN, infinity: Infinity };
  assert.deepEqual(decodeSnapshot(encodeSnapshot(input)), input);
  assert.equal(encodeSnapshot({ b: 1, a: 2 }), encodeSnapshot({ a: 2, b: 1 }));
});

test("decoded snapshots are independent mutable copies", () => {
  const encoded = encodeSnapshot(new Map([["x", { value: 1 }]]));
  const first = decodeSnapshot<Map<string, { value: number }>>(encoded);
  first.get("x")!.value = 99;
  assert.equal(decodeSnapshot<typeof first>(encoded).get("x")!.value, 1);
});
