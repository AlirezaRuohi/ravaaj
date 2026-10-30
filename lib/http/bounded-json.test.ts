import assert from "node:assert/strict";
import test from "node:test";
import { readBoundedJsonObject } from "./bounded-json";

function request(body: string, headers: Record<string, string> = {}) {
  return new Request("https://rawag.test/api", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

test("reads a valid bounded JSON object", async () => {
  const result = await readBoundedJsonObject(request(JSON.stringify({ title: "نیاز معتبر" })), 1024);
  assert.deepEqual(result, { ok: true, value: { title: "نیاز معتبر" } });
});

test("rejects malformed JSON, arrays, null and primitive bodies", async () => {
  for (const body of ["{", "[]", "null", "false", "42", '"text"']) {
    const result = await readBoundedJsonObject(request(body), 1024);
    assert.equal(result.ok, false, body);
    if (!result.ok) assert.equal(result.status, 400);
  }
});

test("returns an empty object for an empty request body", async () => {
  const empty = new Request("https://rawag.test/api", { method: "POST" });
  assert.deepEqual(await readBoundedJsonObject(empty, 1024), { ok: true, value: {} });
});

test("rejects a payload that exceeds the byte limit while reading", async () => {
  const result = await readBoundedJsonObject(request(JSON.stringify({ value: "x".repeat(100) })), 32);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 413);
});

test("measures UTF-8 bytes rather than JavaScript character count", async () => {
  const body = JSON.stringify({ value: "😀😀😀" });
  const byteLength = new TextEncoder().encode(body).byteLength;
  const result = await readBoundedJsonObject(request(body), byteLength - 1);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 413);
});

test("rejects an oversized declared content length before reading the body", async () => {
  const result = await readBoundedJsonObject(request("{}", { "content-length": "2048" }), 128);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 413);
});

test("fails closed when the configured byte ceiling is not finite", async () => {
  for (const limit of [Number.NaN, Number.POSITIVE_INFINITY]) {
    const result = await readBoundedJsonObject(request("{}"), limit);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.status, 413);
  }
});
