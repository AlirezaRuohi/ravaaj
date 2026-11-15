import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const hook = read("lib/hooks/useEntityInteraction.ts");
const loader = read("lib/interactions/batch-loader.ts");
const hamrahiDetail = read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
const hamrahiList = read("app/hamrahi/HamrahiListClient.tsx");
const needList = read("app/needs/NeedsListClient.tsx");
const needDetail = read("app/needs/[slug]/NeedDetailsClient.tsx");
const productList = read("app/products/ProductListClient.tsx");
const productDetail = read("components/products/RavajProductDetailPage.tsx");
const productButtons = read("components/products/InteractionButtons.tsx");

test("initially unknown auth stays unresolved rather than assuming the user is a guest", () => {
  assert.match(hook, /type InteractionLoadStatus = "loading" \| "ready" \| "error"/);
  assert.match(hook, /hasSeededAuth = Boolean\(init\?\.skipFetch && seededState && typeof seededLoggedIn === "boolean"\)/);
  assert.match(hook, /hasSeededAuth \? "ready" : "loading"/);
  assert.match(loader, /typeof data\.loggedIn !== "boolean" \|\| !snapshot\?\.state/);
  assert.match(hook, /loadInteractionSnapshot\(entityType, slug, controller\.signal\)/);
  assert.match(loader, /cache: "no-store"/);
});

test("early click is queued as pending until the real server state is known", () => {
  assert.match(hook, /const queuedActionRef = useRef</);
  assert.match(hook, /if \(actionInFlightRef\.current\) return Promise\.resolve\(undefined\)/);
  assert.match(hook, /actionInFlightRef\.current = true/);
  assert.match(hook, /setPending\(type\)/);
  assert.match(hook, /if \(status === "ready"\) return executeToggle\(type\)/);
  assert.match(hook, /queuedActionRef\.current = \{ type, desiredState: !state\[type\], resolve \}/);
  assert.match(hook, /if \(status !== "ready"\) return;/);
  assert.match(hook, /void executeToggle\(queued\.type, queued\.desiredState\)\.then\(queued\.resolve\)/);
  assert.match(hook, /const desiredState = intendedState \?\? !state\[type\]/);
  assert.match(hook, /setState\(\(previous\) => \(\{ \.\.\.previous, \[type\]: data\.active \}\)\)/);
});

test("failed loading or mutation clears pending and shows a retryable error", () => {
  assert.match(hook, /if \(status !== "error"\) return;/);
  assert.match(hook, /queued\.resolve\(undefined\)/);
  assert.match(hook, /setActionError\("وضعیت حساب دریافت نشد/);
  assert.match(hook, /setActionError\("ارتباط با سرور برقرار نشد/);
  assert.match(hook, /actionInFlightRef\.current = false/);
  assert.match(hook, /setPending\(""\)/);
  assert.match(hook, /if \(status === "error"\) retry\(\)/);
});

test("only an authenticated interaction write can trigger login and replay", () => {
  assert.match(hook, /if \(res\.status === 401\) \{/);
  assert.match(hook, /localStorage\.setItem\(PENDING_KEY/);
  assert.match(hook, /window\.location\.assign/);
  assert.match(hook, /if \(status !== "ready" \|\| !loggedIn \|\| actionInFlightRef\.current\) return;/);
  assert.match(hook, /scheduleEffectTask\(\(\) => void toggle\(intent\.type\)\)/);
});

test("meaningful actions in Hamrahi, products and needs remain clickable during auth loading", () => {
  for (const [name, source] of [
    ["hamrahi detail", hamrahiDetail],
    ["hamrahi list", hamrahiList],
    ["need list", needList],
    ["need detail", needDetail],
    ["product list", productList],
  ]) {
    assert.match(source, /interaction\.toggle\(/, name + " must send interaction through the shared hook");
    assert.match(source, /interaction\.pending/, name + " must display pending feedback");
    assert.doesNotMatch(source, /disabled=\{interaction\.status === "loading" \|\| interaction\.pending !== ""\}/, name + " must not disable early clicks");
  }
  assert.match(needDetail, /busy=\{interaction\.pending === "follow"\}/);
  assert.match(needDetail, /busy=\{interaction\.pending === "save"\}/);
  assert.match(productList, /aria-busy=\{interaction\.pending === "save"\}/);
  assert.match(hamrahiList, /در حال ثبت همراهی/);
});

test("need detail buttons support disabled and animated busy states", () => {
  assert.match(needDetail, /function AnimatedButton\(/);
  assert.match(needDetail, /disabled = false/);
  assert.match(needDetail, /busy = false/);
  assert.match(needDetail, /aria-busy=\{busy\}/);
  assert.match(needDetail, /<Loader2 className="h-4 w-4 animate-spin/);
});

test("tester commitment waits for its own POST response, not a guessed session", () => {
  assert.match(needDetail, /const \[testerPending, setTesterPending\] = useState\(false\)/);
  assert.match(needDetail, /setTesterPending\(true\)/);
  assert.match(needDetail, /if \(response.status === 401\)/);
  assert.match(needDetail, /if \(typeof data.active !== "boolean"\)/);
  assert.match(needDetail, /setIsTester\(data.active\)/);
  assert.match(needDetail, /setTesterPending\(false\)/);
  assert.match(needDetail, /busy=\{testerPending\}/);
});

test("financial support checks the server session after click and remains visibly busy", () => {
  assert.match(needDetail, /const \[payStartPending, setPayStartPending\] = useState\(false\)/);
  assert.match(needDetail, /setPayStartPending\(true\)/);
  assert.match(needDetail, /fetch\(\x60\/api\/interactions\?entityType=need&slug=/);
  assert.match(needDetail, /typeof auth.loggedIn !== "boolean"/);
  assert.match(needDetail, /if \(!auth.loggedIn\)/);
  assert.match(needDetail, /setPayStartPending\(false\)/);
  assert.match(needDetail, /busy=\{payStartPending\}/);
});

test("product detail vote does not redirect based on stale client loggedIn and stays pending", () => {
  assert.match(productDetail, /const handleVoteButtonClick = \(\) => \{\s*\/\/ Queue early votes;[^\n]*\n\s*void interaction\.toggle\("vote"\)/);
  assert.doesNotMatch(productDetail, /if \(!interaction\.loggedIn\)/);
  assert.match(productDetail, /aria-busy=\{interaction\.pending === "vote"\}/);
  assert.match(productDetail, /در حال ثبت رأی/);
  assert.match(productButtons, /aria-busy=\{pending === type\}/);
  assert.match(productButtons, /pendingLabel=\{type === "save" \? "در حال ذخیره" : "در حال ثبت"\}/);
});

test("post-login replay never removes a previously completed vote or support", () => {
  assert.match(hook, /JSON\.stringify\(\{ entityType, slug, type, desiredState \}\)/);
  assert.match(hook, /const desired = typeof intent\.desiredState === "boolean" \? intent\.desiredState : true/);
  assert.match(hook, /if \(state\[intent\.type\] !== desired\) scheduleEffectTask/);
});

test("an early save/support click keeps its requested state even if GET reports already active", () => {
  assert.match(hook, /desiredState: !state\[type\], resolve/);
  assert.match(hook, /async \(type: InteractionType, intendedState\?: boolean\)/);
  assert.match(hook, /void executeToggle\(queued\.type, queued\.desiredState\)/);
  assert.match(hook, /const desiredState = intendedState \?\? !state\[type\]/);
});
