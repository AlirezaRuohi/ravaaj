import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("launched is a fifth independent product-development stage in creator, editor, admin and validation", () => {
  const policy = read("lib/products/submission-policy.ts");
  const creator = read("components/creator/ProductSubmitForm.tsx");
  const edit = read("app/creator/products/[id]/edit/ProductEditPageClient.tsx");
  const admin = read("app/admin/_components/ProductAdminClient.tsx");
  const validator = read("lib/products/submission-validation.ts");
  for (const [name, src] of [["policy", policy], ["creator", creator], ["editor", edit], ["admin", admin]] ) {
    assert.match(src, /"آماده عرضه"/, name);
    assert.match(src, /"عرضه شده"/, name);
  }
  assert.match(creator, /xl:grid-cols-5/);
  assert.match(validator, /isProductSubmissionStage\(input.stage\)/);
});

test("launched product label remains distinct from ready and active statuses", () => {
  const presentation = read("lib/products/presentation.ts");
  const detail = read("lib/ravaj-products.ts");
  const detailPage = read("components/products/RavajProductDetailPage.tsx");
  assert.match(presentation, /\| "launched"/);
  assert.match(presentation, /"عرضه شده".*return "launched"/);
  assert.match(presentation, /launched: "عرضه شده"/);
  assert.match(presentation, /ready: "آماده استفاده"/);
  assert.match(detail, /"ready" \| "launched" \| "preorder"/);
  assert.match(detailPage, /launched: "عرضه شده"/);
  assert.match(detailPage, /<StatusPill status=\{product\.status\} \/>/);
  assert.match(detailPage, /const text = statusLabel\[status\]/);
  assert.match(detailPage, /product\.productInfo\s*\.filter\(\(item\) => item\.label !== "وضعیت"\)/);
});

test("product discovery supports launched status and filters server-side on both query paths", () => {
  const listing = read("app/products/ProductListClient.tsx");
  const api = read("app/api/products/route.ts");
  const db = read("lib/data/products.ts");
  assert.match(listing, /"عرضه شده": "launched"/);
  assert.match(api, /new Set\(\["ready", "launched", "sale", "beta", "building"\]/);
  assert.match(db, /statusGroups\?: Array<"ready" \| "launched" \| "sale"/);
  assert.match(db, /launched: Prisma.sql/);
  assert.match(db, /launched: \{ OR:/);
  assert.match(db, /"آماده عرضه"/);
  assert.doesNotMatch(db, /launched: Prisma.sql`[^\n]*ILIKE '%ready%'/);
});
