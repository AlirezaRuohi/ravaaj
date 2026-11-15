import assert from "node:assert/strict";
import test from "node:test";
import { createInteractionLoader, MAX_INTERACTION_BATCH } from "./batch-loader";
const snapshot = { state: { save: false, support: true, follow: false, vote: false }, counts: { save: 0, support: 3, follow: 0, vote: 0 } };

test("120 cards and duplicate podium consumers use three bounded requests", async () => {
  const batches: string[][] = [];
  const load = createInteractionLoader(async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    batches.push(body.slugs);
    return Response.json({ loggedIn: true, items: Object.fromEntries(body.slugs.map((slug: string) => [slug, snapshot])) });
  });
  const promises = Array.from({ length: 120 }, (_, index) => load("product", `p-${index}`));
  promises.push(load("product", "p-0"), load("product", "p-1"));
  const values = await Promise.all(promises);
  assert.equal(batches.length, 3);
  assert.ok(batches.every((batch) => batch.length <= MAX_INTERACTION_BATCH));
  assert.equal(values[0].loggedIn, true);
  assert.equal(values[0].state.support, true);
});

test("aborting one consumer does not cancel a shared read; later reads refresh auth/state", async () => {
  let calls = 0;
  const load = createInteractionLoader(async () => { calls++; return Response.json({ loggedIn: calls === 1, items: { demo: snapshot } }); });
  const controller = new AbortController();
  const aborted = load("need", "demo", controller.signal);
  const other = load("need", "demo");
  controller.abort();
  await assert.rejects(aborted);
  assert.equal((await other).loggedIn, true);
  assert.equal((await load("need", "demo")).loggedIn, false);
  assert.equal(calls, 2);
});

test("failed batches can retry, unavailable cards fail individually and types are separated", async () => {
  let fail = true;
  const types: string[] = [];
  const load = createInteractionLoader(async (_url, options) => {
    if (fail) { fail = false; return new Response(null, { status: 503 }); }
    types.push(JSON.parse(String(options?.body)).entityType);
    return Response.json({ loggedIn: false, items: { public: snapshot } });
  });
  await assert.rejects(load("product", "public"));
  const values = await Promise.allSettled([load("product", "public"), load("product", "private"), load("campaign", "public")]);
  assert.deepEqual(values.map((value) => value.status), ["fulfilled", "rejected", "fulfilled"]);
  assert.deepEqual(types.sort(), ["campaign", "product"]);
});
