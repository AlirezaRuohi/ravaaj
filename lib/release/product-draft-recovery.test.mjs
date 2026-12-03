import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

async function load(source) {
  const code = stripTypeScriptTypes(source);
  return import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
}

const { commitProductMutation, ProductMutationRequestError } = await load(
  read("../products/mutation-client.ts").replace(/^import .+\n/, ""),
);
const { parseProductFormEvent } = await load(read("../products/submission-funnel.ts"));
const attempt = (name, intent = "draft") => ({
  intent, method: "POST", url: "/api/products",
  payload: { name, publishMode: intent }, formSnapshot: name, idempotent: true,
});

test("ambiguous draft response replays immutable body and key; revised save gets new key", async () => {
  const journal = { current: null };
  const seen = [];
  const request = async (_url, _method, body, key) => {
    seen.push({ body, key });
    if (seen.length === 1) throw new ProductMutationRequestError("network", "network");
    return { ok: true, slug: "known-draft" };
  };
  const first = attempt("version-one");
  await assert.rejects(commitProductMutation(journal, first, request));
  first.payload.name = "mutated by caller";
  const latest = attempt("version-two");
  const recovered = await commitProductMutation(journal, latest, request);
  assert.equal(recovered.replayed, true);
  assert.equal(recovered.sent.formSnapshot, "version-one");
  assert.equal(recovered.result.slug, "known-draft");
  assert.deepEqual(seen[1], seen[0]);
  await commitProductMutation(journal, { ...latest, payload: { ...latest.payload, draftSlug: recovered.result.slug } }, request);
  assert.notEqual(seen[2].key, seen[0].key);
  assert.deepEqual(seen[2].body, { name: "version-two", publishMode: "draft", draftSlug: "known-draft" });
});

test("saving cannot replay an ambiguous final submission; a rejected fresh attempt is not latched", async () => {
  const journal = { current: null };
  await assert.rejects(commitProductMutation(journal, attempt("first"), async () => {
    throw new ProductMutationRequestError("invalid", "server", 400);
  }));
  assert.equal(journal.current, null);
  await assert.rejects(commitProductMutation(journal, attempt("review", "review"), async () => {
    throw new ProductMutationRequestError("proxy", "server", 503);
  }));
  assert.equal(journal.current.intent, "review");
  await assert.rejects(commitProductMutation(journal, attempt("draft"), async () => {
    assert.fail("saving must not replay a review");
  }));
  assert.equal(journal.current.intent, "review");
});

test("funnel rejects malformed identifiers and drops non-enumerated values and personal fields", () => {
  const input = {
    sessionKey: "caecce55-0264-45f8-b052-2bdb41c08f44",
    event: "validation_blocked", mode: "correction", step: 2,
    fields: ["coverImageUrl", "photo@example.invalid", "coverImageUrl", "description"],
    customerName: "synthetic contact",
  };
  assert.deepEqual(parseProductFormEvent(input), {
    sessionKey: input.sessionKey, eventType: "validation_blocked", source: "product_submission_form",
    metadata: { mode: "correction", step: 2, fields: ["coverImageUrl", "description"] },
  });
  assert.equal(parseProductFormEvent({ ...input, step: -1 }), null);
  assert.equal(parseProductFormEvent({ ...input, sessionKey: "synthetic contact" }), null);
  assert.equal(parseProductFormEvent({ ...input, fields: ["synthetic contact"] }), null);
  assert.equal(parseProductFormEvent({ ...input, event: "free-form" }), null);
});

test("correction save stays private and only the guarded resubmit queues a new review round", () => {
  const data = read("../data/products.ts");
  const form = read("../../components/creator/ProductSubmitForm.tsx");
  const patch = read("../../app/api/products/[slug]/route.ts");
  const post = read("../../app/api/products/route.ts");
  assert.match(data, /data\.status = p\.status === ReviewStatus\.needs_edit \? ReviewStatus\.needs_edit : ReviewStatus\.draft/);
  assert.match(data, /submittingForReview = privatelyEditable && data\.status === ReviewStatus\.pending_review/);
  assert.match(data, /where: \{ id: p\.id, status: p\.status, updatedAt: p\.updatedAt, ownerWorkspaceId: p\.ownerWorkspaceId \}/);
  assert.match(data, /if \(submittingForReview\) \{[\s\S]*?reviewRound[\s\S]*?persistContentSubmittedEvents\(tx/);
  assert.match(patch, /const previous = await replay\(\);\s*if \(previous\) return previous;/);
  assert.match(post, /if \(updated\.ok\) return saved\(draftSlug, 200\);\s*return NextResponse\.json/);
  assert.match(form, /purchaseUrl: undefined,\s*price: undefined,\s*priceNote: undefined/);
  assert.match(form, /businessModel: undefined,\s*targetMarkets: undefined/);
  assert.doesNotMatch(form, /(?:localStorage|sessionStorage)\.setItem\([^,\n]+,\s*JSON\.stringify\(form\)/);
});
