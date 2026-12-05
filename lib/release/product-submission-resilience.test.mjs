import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { z } from "zod";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// Execute the production functions with only their I/O dependencies replaced.
// This exercises the route's actual error boundary without a live database,
// Redis instance, or framework request context.
function evaluate(source, exports, dependencies = {}) {
  const code = stripTypeScriptTypes(source, { mode: "transform" })
    .replace(/^import[\s\S]*?from "[^"\n]+";\r?\n/gm, "")
    .replace(/^export /gm, "");
  return runInNewContext(`${code}\n;({ ${exports.join(", ")} });`, {
    Error, URL, Request, Response, JSON, TextDecoder,
    console: { error() {}, warn() {} },
    ...dependencies,
  });
}

function load(path, exports, dependencies) {
  return evaluate(read(path), exports, dependencies);
}

const receipts = load("lib/http/submission-idempotency.ts", [
  "isUniqueSubmissionError", "readSubmissionReceipt", "submissionReplay",
], { createHash, NextResponse: { json: Response.json.bind(Response) } });
const { isDatabaseSchemaDriftError } = load("lib/db/schema-compat.ts", ["isDatabaseSchemaDriftError"]);
const { readBoundedJsonObject } = load("lib/http/bounded-json.ts", ["readBoundedJsonObject"], { TextDecoder });
const { PublicRequestError } = load("lib/http/public-request-error.ts", ["PublicRequestError"]);
const { databaseErrorCodes } = load("lib/db/schema-compat.ts", ["databaseErrorCodes"]);
const { databaseFailure } = load("lib/db/error-policy.ts", ["databaseFailure"], { databaseErrorCodes, isDatabaseSchemaDriftError });
const { isRedisDependencyError } = load("lib/redis-errors.ts", ["isRedisDependencyError"]);
const { ProductValidationError, productMutationFailure } = load(
  "lib/products/mutation-errors.ts",
  ["ProductValidationError", "productMutationFailure"],
  { randomUUID, databaseFailure, PublicRequestError, isRedisDependencyError },
);
const {
  PRODUCT_MAX_TAGS,
  isDigitalProductSubmissionKind,
  isProductSubmissionCategory,
  isProductSubmissionKind,
  isProductSubmissionStage,
  resolveProductSubmissionKind,
} = load(
  "lib/products/submission-policy.ts",
  [
    "PRODUCT_MAX_TAGS",
    "isDigitalProductSubmissionKind",
    "isProductSubmissionCategory",
    "isProductSubmissionKind",
    "isProductSubmissionStage",
    "resolveProductSubmissionKind",
  ],
);
const {
  isValidEmailAddress,
  isValidIranianPhone,
  isValidPublicHttpUrl,
  isValidSlug,
  isValidTextInput,
} = load(
  "lib/validation/input-validation.ts",
  ["isValidEmailAddress", "isValidIranianPhone", "isValidPublicHttpUrl", "isValidSlug", "isValidTextInput"],
);
const { validateProductSubmission } = load(
  "lib/products/submission-validation.ts",
  ["validateProductSubmission"],
  {
    PRODUCT_MAX_TAGS,
    isDigitalProductSubmissionKind,
    isProductSubmissionCategory,
    isProductSubmissionKind,
    isProductSubmissionStage,
    resolveProductSubmissionKind,
    isValidEmailAddress,
    isValidIranianPhone,
    isValidPublicHttpUrl,
    isValidSlug,
    isValidTextInput,
  },
);
const { productSubmissionSchema } = load(
  "lib/products/submission-schema.ts",
  ["productSubmissionSchema"],
  { z, validateProductSubmission },
);
const { withPublicDiscoveryMutation } = load("lib/cache/public-discovery.ts", ["withPublicDiscoveryMutation"], {
  withRequestMemo: (run) => run(), clearRequestMemo() {}, revalidateTag() {},
});

const valid = {
  name: "محصول آزمایشی", tagline: "معرفی محصول", shortDescription: "توضیح کوتاه",
  description: "توضیح محصول", kind: "website", category: "بهره‌وری و مدیریت کسب‌وکار",
  stage: "آماده عرضه", tags: [],
  demoUrl: "https://example.com/preview",
  coverImageUrl: "https://cdn.example.com/cover.webp",
  galleryUrls: ["https://cdn.example.com/detail.webp"],
  publishMode: "review", acceptedTerms: true,
};

function makeRoute(overrides = {}, path = "app/api/products/route.ts", exported = "POST") {
  const writes = [];
  const activity = [];
  const dependencies = {
    NextResponse: { json: Response.json.bind(Response) },
    withPublicDiscoveryMutation,
    scheduleSecurityActivity: (_request, kind, context) => activity.push({ kind, ...context }),
    ...receipts,
    prisma: { product: { findUnique: async () => null } },
    ReviewStatus: { draft: "draft", pending_review: "pending_review" },
    getCurrentUser: async () => ({ id: "user-1", name: "سازنده" }),
    getSessionUserId: async () => "user-1",
    consumeRateLimit: async () => ({ allowed: true }),
    rateLimitResponse: () => Response.json({ message: "محدودیت درخواست" }, { status: 429 }),
    authenticatedWriteRateLimit: async () => null,
    getActiveWorkspaceForUser: async () => ({ role: "owner", workspace: { id: "workspace-1", displayName: "حساب سازنده" } }),
    canManageWorkspaceContent: (role) => ["owner", "admin", "content"].includes(role),
    resolveContentWorkspaceForUser: async (_userId, requestedWorkspaceId) => {
      if (requestedWorkspaceId && requestedWorkspaceId !== "workspace-1") {
        throw new PublicRequestError("اجازه مدیریت محتوای این فضای کاری را نداری.", "WORKSPACE_CONTENT_FORBIDDEN", 403);
      }
      return { role: "owner", workspace: { id: "workspace-1", displayName: "حساب سازنده" } };
    },
    resolvePublisherIdentity: async () => ({
      workspaceId: "workspace-1",
      displayName: "حساب سازنده",
      image: null,
      profileHref: "/makers/account",
      displayType: "organization",
      organizationType: "brand",
      headline: null,
      bio: null,
      publicLocation: null,
      websiteUrl: null,
      plusBadge: false,
    }),
    dbCreateProduct: async (...args) => { writes.push({ kind: "create", args }); return { slug: "created-product" }; },
    dbUpdateProduct: async (...args) => { writes.push({ kind: "update", args }); return { ok: true }; },
    productMutationFailure,
    productSubmissionSchema,
    validateProductSubmission,
    readBoundedJsonObject,
    isProductSubmissionCategory,
    isProductSubmissionStage,
    ...overrides,
  };
  return { run: load(path, [exported], dependencies)[exported], writes, activity };
}

function request(payload = valid, method = "POST") {
  return new Request("https://example.test/api/products", {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
}

function failing(message, code) {
  const error = Object.assign(new Error(message), code ? { code } : {});
  return async () => { throw error; };
}

test("valid submissions retain authenticated ownership and require admin review", async () => {
  const route = makeRoute();
  const response = await route.run(request({ ...valid, creatorId: "attacker", ownerWorkspaceId: "workspace-1", status: "published", faq: [{ question: "پرسش", answer: "پاسخ" }] }));
  assert.equal(response.status, 201);
  assert.equal((await response.json()).slug, "created-product");
  assert.equal(route.writes.length, 1);
  const [payload, owner, options] = route.writes[0].args;
  assert.equal(owner.id, "user-1");
  assert.equal(owner.workspaceId, "workspace-1");
  assert.equal(options.status, "pending_review");
  assert.deepEqual(route.activity, [{ kind: "product_submitted", userId: "user-1", target: "created-product", status: 201 }]);
  assert.equal(payload.status, undefined);
  assert.equal(payload.faq[0].answer, "پاسخ");
});

test("review submissions accept product viewing links without a scheme", async () => {
  const route = makeRoute();
  const response = await route.run(request({ ...valid, demoUrl: "test.com/product" }));
  assert.equal(response.status, 201);
  assert.equal(route.writes.length, 1);
});

test("review submissions reject a missing or insecure product viewing link without writes", async () => {
  for (const demoUrl of ["", "   ", "http://example.com/preview", "https://localhost/internal"]) {
    const route = makeRoute();
    const response = await route.run(request({ ...valid, demoUrl }));
    assert.equal(response.status, 400);
    assert.equal(route.writes.length, 0);
    const error = await response.json();
    assert.ok(error.fields?.includes("demoUrl"));
  }
});

test("product edit submissions accept product viewing links without a scheme", async () => {
  const route = makeRoute({}, "app/api/products/[slug]/route.ts", "PATCH");
  const response = await route.run(request({ ...valid, demoUrl: "www.test.com/product" }, "PATCH"), { params: Promise.resolve({ slug: "existing-product" }) });
  assert.equal(response.status, 200);
  assert.equal(route.writes.length, 1);
});

test("product edit submission rejects a missing viewing link without writes", async () => {
  const route = makeRoute({}, "app/api/products/[slug]/route.ts", "PATCH");
  const response = await route.run(request({ ...valid, demoUrl: "" }, "PATCH"), { params: Promise.resolve({ slug: "existing-product" }) });
  assert.equal(response.status, 400);
  assert.equal(route.writes.length, 0);
  assert.ok((await response.json()).fields?.includes("demoUrl"));
});

test("an explicit publisher identity is authorized and never silently falls back", async () => {
  const denied = makeRoute();
  const deniedResponse = await denied.run(request({ ...valid, ownerWorkspaceId: "workspace-other" }));
  assert.equal(deniedResponse.status, 403);
  assert.equal(denied.writes.length, 0);

  const legacy = makeRoute();
  const legacyResponse = await legacy.run(request(valid));
  assert.equal(legacyResponse.status, 201);
  assert.equal(legacy.writes[0].args[1].workspaceId, "workspace-1");
});

test("anonymous, rate-limited and unauthorized users cannot create products", async () => {
  for (const [overrides, expected] of [
    [{ getCurrentUser: async () => null }, 401],
    [{ consumeRateLimit: async () => ({ allowed: false, retryAfter: 60 }) }, 429],
    [{ resolveContentWorkspaceForUser: async () => { throw new PublicRequestError("اجازه ثبت محصول نداری.", "WORKSPACE_CONTENT_FORBIDDEN", 403); } }, 403],
  ]) {
    const route = makeRoute(overrides);
    assert.equal((await route.run(request())).status, expected);
    assert.equal(route.writes.length, 0);
  }
});

test("session, quota, workspace and database failures all return safe JSON", async () => {
  for (const [dependency, message, prismaCode, expectedCode] of [
    ["getCurrentUser", "Connection is closed", undefined, "PRODUCT_STATE_STORE_UNAVAILABLE"],
    ["consumeRateLimit", "ERR max requests limit exceeded", undefined, "PRODUCT_STATE_STORE_UNAVAILABLE"],
    ["resolveContentWorkspaceForUser", "workspace_members does not exist", "P2021", "DATABASE_MIGRATION_REQUIRED"],
    ["resolveContentWorkspaceForUser", "missing ownership column", "P2022", "DATABASE_MIGRATION_REQUIRED"],
    ["dbCreateProduct", "pool exhausted", "P2024", "PRODUCT_DATABASE_UNAVAILABLE"],
  ]) {
    const route = makeRoute({ [dependency]: failing(message, prismaCode) });
    const response = await route.run(request());
    assert.equal(response.status, 503, dependency);
    assert.equal(response.headers.get("Retry-After"), "60");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    const body = await response.json();
    assert.equal(body.code, expectedCode);
    assert.equal(body.ok, false);
    assert.ok(body.requestId);
    assert.ok(!body.message.includes(message));
    assert.equal(route.writes.length, 0);
  }
});

test("draft publication updates the existing draft and its failures stay inside the boundary", async () => {
  const route = makeRoute();
  const response = await route.run(request({ ...valid, draftSlug: " existing-draft " }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).slug, "existing-draft");
  assert.equal(route.writes.length, 1);
  assert.equal(route.writes[0].kind, "update");
  assert.equal(route.writes[0].args[0], "existing-draft");
  assert.deepEqual(route.activity, [{ kind: "product_submitted", userId: "user-1", target: "existing-draft", status: 200 }]);
  const broken = makeRoute({ dbUpdateProduct: failing("missing column", "P2022") });
  assert.equal((await broken.run(request({ ...valid, draftSlug: "existing-draft" }))).status, 503);
  assert.equal(broken.writes.length, 0);
});

test("a denied draft update cannot fall through to a new product", async () => {
  const route = makeRoute({ dbUpdateProduct: async () => ({ ok: false, status: 403, error: "اجازه ویرایش نداری" }) });
  assert.equal((await route.run(request({ ...valid, draftSlug: "not-owned" }))).status, 403);
  assert.equal(route.writes.length, 0);
});

test("malformed bodies and invalid field types return 400 without a product write", async () => {
  for (const payload of [null, [], "text", { ...valid, name: 17 }, { ...valid, name: "   " }, { ...valid, galleryUrls: [123] }, { ...valid, features: "wrong type" }, { ...valid, publishMode: "published" }]) {
    const route = makeRoute();
    assert.equal((await route.run(request(payload))).status, 400);
    assert.equal(route.writes.length, 0);
  }
  const route = makeRoute();
  assert.equal((await route.run(new Request("https://example.test/api/products", { method: "POST", body: "{" }))).status, 400);
});

test("a missing previously saved draft does not create a replacement", async () => {
  const route = makeRoute({ dbUpdateProduct: async () => ({ ok: false, status: 404, error: "not found" }) });
  assert.equal((await route.run(request({ ...valid, draftSlug: "missing-draft" }))).status, 404);
  assert.equal(route.writes.length, 0);
});

test("incomplete drafts remain supported", async () => {
  const route = makeRoute();
  const response = await route.run(request({ publishMode: "draft" }));
  assert.equal(response.status, 201);
  assert.equal(route.writes[0].args[2].status, "draft");
  assert.ok(route.writes[0].args[0].name);
});

test("validation messages survive but unexpected internal errors are not leaked", async () => {
  const message = "لینک محصول معتبر نیست";
  const invalid = makeRoute({ dbCreateProduct: async () => { throw new ProductValidationError(message); } });
  const rejected = await invalid.run(request());
  assert.equal(rejected.status, 400);
  assert.equal((await rejected.json()).message, message);
  const failed = await makeRoute({ dbCreateProduct: failing("private-database-connection-details") }).run(request());
  assert.equal(failed.status, 500);
  assert.ok(!(await failed.text()).includes("private-database-connection-details"));
});

test("edit requests require the same current publication consent as create", async () => {
  const path = "app/api/products/[slug]/route.ts";
  const denied = makeRoute({}, path, "PATCH");
  const deniedResponse = await denied.run(
    request({ ...valid, acceptedTerms: false }, "PATCH"),
    { params: Promise.resolve({ slug: "existing-product" }) },
  );
  assert.equal(deniedResponse.status, 400);
  assert.equal(denied.writes.length, 0);

  const accepted = makeRoute({}, path, "PATCH");
  const acceptedResponse = await accepted.run(
    request({ ...valid, acceptedTerms: true }, "PATCH"),
    { params: Promise.resolve({ slug: "existing-product" }) },
  );
  assert.equal(acceptedResponse.status, 200);
  assert.equal(accepted.writes.length, 1);
});

test("edit requests use the same error boundary and preserve review responses", async () => {
  const path = "app/api/products/[slug]/route.ts";
  for (const dependency of ["getSessionUserId", "authenticatedWriteRateLimit", "dbUpdateProduct"]) {
    const route = makeRoute({ [dependency]: failing("Connection is closed") }, path, "PATCH");
    assert.equal((await route.run(request(valid, "PATCH"), { params: Promise.resolve({ slug: "existing-product" }) })).status, 503);
  }
  const route = makeRoute({ dbUpdateProduct: async () => ({ ok: true, pendingReview: true, requestId: "review-1" }) }, path, "PATCH");
  const response = await route.run(request(valid, "PATCH"), { params: Promise.resolve({ slug: "existing-product" }) });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.pendingReview, true);
  assert.equal(body.requestId, "review-1");
});

function client(fetch) {
  return load("lib/products/mutation-client.ts", ["requestProductMutation", "ProductMutationRequestError", "commitProductMutation"], { fetch, crypto: { randomUUID } });
}

test("non-JSON error responses are server failures, not internet errors", async () => {
  for (const [body, status] of [[null, 500], ["<html>Bad Gateway</html>", 502], ["", 503]]) {
    const { requestProductMutation } = client(async () => new Response(body, { status }));
    await assert.rejects(requestProductMutation("/api/products", "POST", valid), (error) => error.kind === "server" && !error.message.includes("اینترنت"));
  }
});

test("unverifiable successful responses never report success or automatically retry", async () => {
  for (const response of [new Response("<html>Login</html>"), new Response(null, { status: 201 }), Response.json(null), Response.json({ ok: true }), Response.json({ ok: false })]) {
    let calls = 0;
    const { requestProductMutation } = client(async () => { calls++; return response; });
    await assert.rejects(requestProductMutation("/api/products", "POST", valid), (error) => error.kind === "response" && error.message.includes("فهرست محصولاتت"));
    assert.equal(calls, 1);
  }
});

test("network failures are distinguished and writes are attempted only once", async () => {
  let calls = 0;
  const { requestProductMutation } = client(async () => { calls++; throw new TypeError("Failed to fetch"); });
  await assert.rejects(requestProductMutation("/api/products", "POST", valid), (error) => error.kind === "network");
  assert.equal(calls, 1);
});

test("server validation and session errors remain actionable", async () => {
  const invalid = client(async () => Response.json({ message: "لینک نامعتبر است" }, { status: 400 }));
  await assert.rejects(invalid.requestProductMutation("/api/products", "POST", valid), { message: "لینک نامعتبر است" });
  const expired = client(async () => new Response(null, { status: 401 }));
  await assert.rejects(expired.requestProductMutation("/api/products", "POST", valid), /دوباره وارد شو/);
});

test("successful create and edit responses retain the API contract", async () => {
  const recorded = [];
  const { requestProductMutation } = client(async (url, options) => {
    recorded.push({ url, options });
    return Response.json(options.method === "POST" ? { ok: true, slug: "new-product" } : { ok: true, pendingReview: true });
  });
  assert.equal((await requestProductMutation("/api/products", "POST", valid)).slug, "new-product");
  assert.equal((await requestProductMutation("/api/products/existing", "PATCH", valid)).pendingReview, true);
  assert.equal(recorded[0].options.credentials, "include");
  assert.equal(recorded[0].options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(recorded[0].options.body), valid);
});

function formWithBlockedStorage(editingDraft = false) {
  const state = { error: "", submitted: false, draftSlug: "", toasts: [], writes: [] };
  const source = read("components/creator/ProductSubmitForm.tsx");
  const draftStart = source.indexOf("  function buildMutation(");
  const draftEnd = source.indexOf("\n  function handleNext()", draftStart);
  const submitStart = source.indexOf("  async function handleSubmit(");
  const submitEnd = source.indexOf("\n  function confirmLeave(", submitStart);
  assert.ok(draftStart > 0 && draftEnd > draftStart && submitStart > 0 && submitEnd > submitStart);
  const { commitProductMutation, ProductMutationRequestError } = client(async (url, init) => {
    state.writes.push({ url, method: init.method, mode: JSON.parse(init.body).publishMode });
    return Response.json({ ok: true, slug: "saved-product" }, { status: editingDraft ? 200 : 201 });
  });
  const functions = evaluate(source.slice(draftStart, draftEnd) + source.slice(submitStart, submitEnd), ["saveDraft", "handleSubmit"], {
    isEditMode: editingDraft, editingDraft, editingCorrection: false, canSaveExisting: editingDraft,
    productSlug: editingDraft ? "saved-product" : undefined, previousReviewSlug: "",
    anyMediaBusy: false, ownerWorkspaceId: "ws-test", form: {},
    buildSubmissionPayload: (publishMode) => ({ ...valid, publishMode }), commitProductMutation, ProductMutationRequestError,
    validateProductSubmission: () => [],
    submissionPayloadForValidation: () => valid,
    presentValidationIssues: () => false,
    window: { sessionStorage: { setItem() { throw new Error("Storage blocked"); }, removeItem() { throw new Error("Storage blocked"); } } },
    Date, submittingNow: { current: false }, version: { current: undefined },
    draftSlug: "", pending: { current: null },
    setDraftSaving() {}, setLoading() {}, setSavedForm() {}, setPendingIntent() {}, setHasSavedExisting() {},
    setPreviousReviewSlug() {}, track() {},
    setDraftSlug: (slug) => { state.draftSlug = slug; },
    setError: (error) => { state.error = error; },
    setSubmitted: (value) => { state.submitted = value; },
    showDashboardToast: (toast) => state.toasts.push(toast),
  });
  return { ...functions, state };
}

test("blocked browser storage cannot turn a successful submission into a failure", async () => {
  const form = formWithBlockedStorage();
  await form.handleSubmit();
  assert.equal(form.state.submitted, true);
  assert.equal(form.state.error, "");
});

test("draft references and success messages survive blocked browser storage", async () => {
  const form = formWithBlockedStorage();
  await form.saveDraft();
  assert.equal(form.state.draftSlug, "saved-product");
  assert.equal(form.state.toasts.at(-1).type, "success");
});

test("reopened drafts can be saved independently of submitting the same product", async () => {
  const form = formWithBlockedStorage(true);
  await form.saveDraft();
  assert.equal(form.state.submitted, false);
  await form.handleSubmit();
  assert.equal(form.state.submitted, true);
  assert.deepEqual(form.state.writes, [
    { url: "/api/products/saved-product", method: "PATCH", mode: "draft" },
    { url: "/api/products/saved-product", method: "PATCH", mode: "review" },
  ]);
});

test("merged product error handling preserves raw SQL conflicts and missing records", async () => {
  for (const [error, status, code] of [
    [{ code: "P2010", meta: { code: "23505" } }, 409, "PRODUCT_CONFLICT"],
    [{ code: "P2010", meta: { code: "23503" } }, 409, "PRODUCT_RELATION_CONFLICT"],
    [{ code: "P2034" }, 409, "CONCURRENT_UPDATE"],
    [{ code: "P2025" }, 404, "RECORD_NOT_FOUND"],
  ]) {
    const response = productMutationFailure(error, "update");
    assert.equal(response.status, status);
    assert.equal((await response.json()).code, code);
  }
});
