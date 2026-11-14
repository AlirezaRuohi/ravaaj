import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import { withWorkspaceErrors, WorkspaceError } from "./errors";
import { withApiErrors } from "../http/api-errors";
import { PublicRequestError } from "../http/public-request-error";
import { productMutationFailure } from "../products/mutation-errors";
import { productSubmissionSchema } from "../products/submission-schema";
import { readBoundedJsonObject } from "../http/bounded-json";
import { isValidEmailAddress, isValidTextInput } from "../validation/input-validation";
import { PRODUCT_LANDING_KIND_DB_VALUES } from "../products/presentation";
import { validateProductSubmission } from "../products/submission-validation";
import { isProductSubmissionCategory, isProductSubmissionStage } from "../products/submission-policy";
import { resolveProductCategoryQuery } from "../product-categories";
import { prisma } from "../db/prisma";
import { assertWorkspaceContentAccess, assertWorkspaceFinanceAccess, assertWorkspaceMemberAdminAccess } from "./service";

const nativeRequire = createRequire(import.meta.url);
type Handler = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;

// Execute the actual route source with isolated auth/storage dependencies.
function loadRoute(file: string, prisma: unknown, access: () => Promise<unknown> = async () => undefined, extra: Record<string, unknown> = {}) {
  const bindings: Record<string, unknown> = {
    "@/lib/workspaces/errors": { withWorkspaceErrors },
    "@/lib/http/api-errors": { withApiErrors },
    "@/lib/products/mutation-errors": { productMutationFailure },
    "@/lib/products/submission-schema": { productSubmissionSchema },
    "@/lib/http/bounded-json": { readBoundedJsonObject },
    "@/lib/validation/input-validation": { isValidEmailAddress, isValidTextInput },
    "@/lib/products/submission-validation": { validateProductSubmission },
    "@/lib/products/submission-policy": { isProductSubmissionCategory, isProductSubmissionStage },
    "@/lib/product-categories": { resolveProductCategoryQuery },
    "@/lib/cache/public-discovery": { publicDiscoveryTag: (kind: string) => `test-discovery:${kind}` },
    "@/lib/products/presentation": { PRODUCT_LANDING_KIND_DB_VALUES },
    "@/lib/auth/session": { getSessionUserId: async () => "user-1" },
    "@/lib/db/prisma": { prisma },
    "@/lib/public-profiles/publisher-identity": {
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
    },
    "@/lib/workspaces/service": {
      assertWorkspaceFinanceAccess: access,
      resolveContentWorkspaceForUser: async () => ({
        role: "owner",
        workspace: { id: "workspace-1", displayName: "حساب سازنده" },
      }),
    },
    "@/lib/campaign-taxonomy": {
      normalizeIranIban: (value: unknown) => String(value ?? ""),
      isValidIranIban: (value: string) => /^IR\d{24}$/.test(value),
    },
  };
  Object.assign(bindings, extra);
  const testModule = { exports: {} as Record<string, Handler> };
  const source = readFileSync(file, "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(output, {
    module: testModule, exports: testModule.exports, Request, Response, URL, console,
    require: (id: string) => {
      if (id in bindings) return bindings[id];
      if (id.startsWith("@/")) throw new Error("Unexpected dependency: " + id);
      return nativeRequire(id);
    },
  }, { filename: file });
  return testModule.exports;
}
const context = () => ({ params: Promise.resolve({ id: "workspace-1" }) });
const request = (body: unknown, method = "PATCH") => new Request("http://localhost/api/me/workspaces/workspace-1/billing", {
  method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});

test("public product GET tags shared responses while referrer-derived filters stay private", async () => {
  const route = loadRoute("app/api/products/route.ts", {}, undefined, {
    "@/lib/auth/session": {},
    "@/lib/data/products": { dbListProducts: async () => [], dbCountProducts: async () => 0 },
    "@/lib/security/rate-limit": {},
    "@/lib/workspaces/context": {},
    "@/lib/workspaces/types": {},
  });
  const shared = await route.GET(new Request("http://localhost/api/products"), context());
  assert.equal(shared.status, 200);
  assert.equal(shared.headers.get("Vercel-Cache-Tag"), "test-discovery:product");
  assert.match(shared.headers.get("Cache-Control") ?? "", /public, s-maxage=60/);
  const privateResponse = await route.GET(new Request("http://localhost/api/products", {
    headers: { Referer: "http://localhost/products?category=tools" },
  }), context());
  assert.equal(privateResponse.status, 200);
  assert.equal(privateResponse.headers.get("Vercel-Cache-Tag"), null);
  assert.equal(privateResponse.headers.get("Cache-Control"), "private, no-store");
});

test("partial billing PATCH retains omitted stored fields and allows explicit clearing", async () => {
  let stored: Record<string, unknown> = { legalName: "Before", nationalId: "123", financeEmail: "billing@example.com" };
  const route = loadRoute("app/api/me/workspaces/[id]/billing/route.ts", {
    billingProfile: { upsert: async ({ update }: { update: Record<string, unknown> }) => (stored = { ...stored, ...update }) },
  });
  assert.equal((await route.PATCH(request({ legalName: "After" }), context())).status, 200);
  assert.deepEqual(stored, { legalName: "After", nationalId: "123", financeEmail: "billing@example.com" });
  assert.equal((await route.PATCH(request({ financeEmail: "" }), context())).status, 200);
  assert.equal(stored.financeEmail, null);
  assert.equal(stored.nationalId, "123");
});

test("invalid billing bodies cannot write to storage", async () => {
  let writes = 0;
  const route = loadRoute("app/api/me/workspaces/[id]/billing/route.ts", {
    billingProfile: { upsert: async () => { writes++; } },
  });
  for (const body of [null, [], "invalid", { nationalId: 123 }]) {
    assert.equal((await route.PATCH(request(body), context())).status, 400);
  }
  const malformed = new Request("http://localhost/billing", { method: "PATCH", body: "{" });
  assert.equal((await route.PATCH(malformed, context())).status, 400);
  assert.equal(writes, 0);
});

test("database failures during access checks are 503, while missing permission is 403", async (t) => {
  t.mock.method(console, "error", () => undefined);
  for (const error of [{ code: "P2021" }, { code: "P2024" }]) {
    const route = loadRoute("app/api/me/workspaces/[id]/billing/route.ts", {}, async () => { throw error; });
    const response = await route.GET(new Request("http://localhost/billing"), context());
    assert.equal(response.status, 503);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  }
  const route = loadRoute("app/api/me/workspaces/[id]/billing/route.ts", {}, async () => {
    throw new WorkspaceError("WORKSPACE_FINANCE_FORBIDDEN", "اجازه مشاهده اطلاعات مالی را نداری.", 403);
  });
  const response = await route.GET(new Request("http://localhost/billing"), context());
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, "WORKSPACE_FINANCE_FORBIDDEN");
});

test("editing a default payout account preserves its default and unchanged verification", async () => {
  let saved: Record<string, unknown> | undefined;
  const verifiedAt = new Date("2026-08-01");
  const tx = { payoutAccount: {
    count: async () => 2,
    findUnique: async () => ({ isDefault: true, status: "verified", holderName: "Account Holder", verifiedAt }),
    updateMany: async () => { throw new Error("Unrelated defaults must not be cleared"); },
    upsert: async ({ update }: { update: Record<string, unknown> }) => { saved = update; return update; },
  } };
  const route = loadRoute("app/api/me/workspaces/[id]/payout-accounts/route.ts", {
    workspace: { findUnique: async () => ({ type: "personal" }) },
    $transaction: async (run: (db: typeof tx) => Promise<unknown>) => run(tx),
  });
  const response = await route.POST(request({ iban: "IR" + "1".repeat(24), holderName: "Account Holder" }, "POST"), context());
  assert.equal(response.status, 201);
  assert.equal(saved?.isDefault, true);
  assert.equal(saved?.status, "verified");
  assert.equal(saved?.verifiedAt, verifiedAt);
});

test("unexpected failures expose a support reference without raw diagnostics", async (t) => {
  t.mock.method(console, "error", () => undefined);
  const response = await withWorkspaceErrors("test", "ذخیره صورتحساب", async () => { throw new Error("SELECT secret FROM private"); });
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.ok(body.requestId);
  assert.match(body.message, /ذخیره صورتحساب/);
  assert.doesNotMatch(JSON.stringify(body), /SELECT|private|secret/);
});

test("product creation distinguishes safe validation from database and unexpected failures", async (t) => {
  t.mock.method(console, "error", () => undefined);
  for (const [error, status] of [
    [new PublicRequestError("لینک محصول معتبر نیست."), 400],
    [{ code: "P2022", message: "SECRET query" }, 503],
    [new Error("SECRET query"), 500],
  ] as const) {
    const route = loadRoute("app/api/products/route.ts", {}, undefined, {
      "@/lib/auth/session": { getCurrentUser: async () => ({ id: "user-1" }) },
      "@/lib/security/rate-limit": { consumeRateLimit: async () => ({ allowed: true }) },
      "@/lib/workspaces/context": { getActiveWorkspaceForUser: async () => ({ role: "owner", workspace: { id: "workspace-1" } }) },
      "@/lib/workspaces/types": { canManageWorkspaceContent: () => true },
      "@/lib/data/products": { dbCreateProduct: async () => { throw error; } },
    });
    const response = await route.POST(request({ publishMode: "draft" }, "POST"), context());
    assert.equal(response.status, status);
    const body = await response.json();
    assert.doesNotMatch(JSON.stringify(body), /SECRET/);
    if (error instanceof PublicRequestError) assert.equal(body.message, error.message);
  }
});

test("product creation reports schema failure before the insert as a controlled 503", async (t) => {
  t.mock.method(console, "error", () => undefined);
  const route = loadRoute("app/api/products/route.ts", {}, undefined, {
    "@/lib/auth/session": { getCurrentUser: async () => ({ id: "user-1" }) },
    "@/lib/security/rate-limit": { consumeRateLimit: async () => ({ allowed: true }) },
    "@/lib/workspaces/service": {
      assertWorkspaceFinanceAccess: async () => undefined,
      resolveContentWorkspaceForUser: async () => { throw { code: "P2021" }; },
    },
    "@/lib/data/products": {},
  });
  assert.equal((await route.POST(request({ publishMode: "draft" }, "POST"), context())).status, 503);
});

test("inactive workspaces cannot pass content, finance, or member administration checks", async (t) => {
  const originalFindUnique = prisma.workspaceMember.findUnique;
  prisma.workspaceMember.findUnique = (async () => ({
    status: "active", role: "owner", workspace: { status: "suspended" },
  })) as unknown as typeof originalFindUnique;
  t.after(() => { prisma.workspaceMember.findUnique = originalFindUnique; });
  for (const check of [assertWorkspaceContentAccess, assertWorkspaceFinanceAccess, assertWorkspaceMemberAdminAccess]) {
    await assert.rejects(() => check("user-1", "workspace-1"), (error: unknown) => error instanceof WorkspaceError && error.httpStatus === 403);
  }
});

test("product validation names missing fields and rejects non-text input without writing", async () => {
  let writes = 0;
  const route = loadRoute("app/api/products/route.ts", {}, undefined, {
    "@/lib/auth/session": { getCurrentUser: async () => ({ id: "user-1" }) },
    "@/lib/security/rate-limit": { consumeRateLimit: async () => ({ allowed: true }) },
    "@/lib/workspaces/context": { getActiveWorkspaceForUser: async () => ({ role: "owner", workspace: { id: "workspace-1" } }) },
    "@/lib/workspaces/types": { canManageWorkspaceContent: () => true },
    "@/lib/data/products": { dbCreateProduct: async () => { writes++; } },
  });
  const invalid = await route.POST(request({ name: 123, publishMode: "draft" }, "POST"), context());
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).message, /نام محصول/);
  const missing = await route.POST(request({ name: "   " }, "POST"), context());
  assert.equal(missing.status, 400);
  assert.ok((await missing.json()).fields.includes("name"));
  assert.equal(writes, 0);
});
