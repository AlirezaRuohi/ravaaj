import assert from "node:assert/strict";
import test from "node:test";
import { DashboardResourceStore } from "./resource-store";
import { dashboardMutationTargets } from "./mutation-policy";
import { dashboardViewUrl } from "./navigation";

test("fresh revisits and concurrent subscribers share one read", async () => {
  let now = 1;
  let requests = 0;
  const store = new DashboardResourceStore(() => now);
  const load = async () => ++requests;
  await Promise.all([store.read("/list", load, 30), store.read("/list", load, 30)]);
  await store.read("/list", load, 30);
  assert.equal(requests, 1);
  now += 31;
  await store.read("/list", load, 30);
  assert.equal(store.snapshot("/list").data, 2);
});

test("mutation rejects old completions and does not revive removed data on an offline revisit", async () => {
  const store = new DashboardResourceStore();
  await store.read("/api/me/products", async () => ["removed"], 30_000);
  let finishOld!: (value: string[]) => void;
  const pending = store.read("/api/me/products", () => new Promise<string[]>(resolve => { finishOld = resolve; }), 0);
  await Promise.resolve();
  store.invalidate(key => dashboardMutationTargets("/api/products/removed").includes(key));
  finishOld(["removed"]);
  await pending;
  await assert.rejects(store.read("/api/me/products", async () => { throw new Error("offline"); }, 0));
  assert.equal(store.snapshot("/api/me/products").data, undefined);
});

test("a different scope sees no old data and unauthorized reads revoke the session cache", async () => {
  const alpha = new DashboardResourceStore();
  const bravo = new DashboardResourceStore();
  await alpha.read("/same", async () => ["private"], 30_000);
  assert.equal(bravo.snapshot("/same").data, undefined);
  await assert.rejects(alpha.read("/denied", async () => { throw Object.assign(new Error("unauthorized"), { status: 401 }); }, 0));
  assert.equal(alpha.snapshot("/same").data, undefined);
  await assert.rejects(alpha.read("/same", async () => ["other session"], 0), /unauthorized/);
});

test("quick return keeps the existing read while a departed subscriber cancels a slow read", async () => {
  const store = new DashboardResourceStore();
  let signal: AbortSignal | undefined;
  let finish!: (value: string) => void;
  const leave = store.subscribe("/slow", () => {});
  const pending = store.read("/slow", request => {
    signal = request;
    return new Promise(resolve => { finish = resolve; });
  }, 30_000);
  await Promise.resolve();
  leave();
  const leaveAgain = store.subscribe("/slow", () => {});
  assert.equal(store.read("/slow", async () => "duplicate", 30_000), pending);
  leaveAgain();
  await new Promise(resolve => setTimeout(resolve, 180));
  assert.equal(signal?.aborted, true);
  finish("late");
  await pending;
  assert.equal(store.snapshot("/slow").data, undefined);
});

test("focus refreshes only expired subscribed resources, without aborting an existing read", async () => {
  let now = 1;
  const store = new DashboardResourceStore(() => now);
  const reads: string[] = [];
  const load = (key: string) => async () => { reads.push(key); return key; };
  const unsubscribe = ["fresh", "expired", "pending"].map(key => store.subscribe(key, () => {}));
  await Promise.all([
    store.read("fresh", load("fresh"), 300),
    store.read("expired", load("expired"), 30),
    store.read("inactive", load("inactive"), 30),
  ]);
  const fresh = store.snapshot("fresh");
  const inactive = store.snapshot("inactive");

  now += 30;
  const pending = store.read("pending", load("pending"), 30);
  store.revalidateStale();
  store.revalidateStale();
  await Promise.all([pending, store.read("expired", load("expired"), 30)]);
  assert.deepEqual(reads, ["fresh", "expired", "inactive", "pending", "expired"]);
  assert.equal(store.snapshot("fresh"), fresh);
  assert.equal(store.snapshot("inactive"), inactive);
  unsubscribe.forEach(leave => leave());
});

test("dashboard mutations refresh the view models written by each sensitive flow", () => {
  for (const route of ["/api/products", "/api/products/example", "/api/needs/example/connections", "/api/campaigns/example/stop-request"]) {
    assert.ok(dashboardMutationTargets(route).includes("/api/me/overview"), route);
    assert.ok(dashboardMutationTargets(route).includes("/api/me/" + route.split("/")[2]), route);
  }
  for (const route of ["/api/payments", "/api/me/wallet/topup", "/api/me/wallet/card-to-card/example/receipt", "/api/me/revenue/promotions?workspaceId=org"]) {
    assert.ok(dashboardMutationTargets(route).includes("/api/me/wallet"), route);
    assert.ok(dashboardMutationTargets(route).includes("/api/me/payments"), route);
  }
  assert.ok(dashboardMutationTargets("/api/payments").includes("/api/me/interactions"));
  assert.deepEqual(dashboardMutationTargets("/api/me/need-refund-requests"), ["/api/me/support"]);
  assert.deepEqual(dashboardMutationTargets("/api/me/support/example/messages"), ["/api/me/support"]);
  assert.deepEqual(dashboardMutationTargets("/api/me/workspaces/example"), ["*"]);
  assert.deepEqual(dashboardMutationTargets("/api/me/notifications"), ["/api/me/overview"]);
  assert.deepEqual(dashboardMutationTargets("/api/me/data-export"), []);
});

test("dashboard action URL keeps the workspace and uses only the destination's filters", () => {
  const current = new URL("https://example.test/me?view=products&workspace=org&product=old&tab=review");
  const target = dashboardViewUrl(current, "payments", "payment=order-1");
  assert.equal(target.pathname + target.search, "/me?view=payments&workspace=org&payment=order-1");
  assert.equal(dashboardViewUrl(current, "for-me").search, "?workspace=org");
});
