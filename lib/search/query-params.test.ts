import assert from "node:assert/strict";
import test from "node:test";
import { cleanPublicSearchParams, parsePublicSearchPagination } from "@/lib/search/query-params";

test("public search drops invalid enum filters instead of turning them into empty-result filters", () => {
  const params = new URLSearchParams({
    q: "  ÙØ§Ú©ØªÙˆØ±ÛŒÙ†Ùˆ  ",
    type: "products",
    idea_stage: "not-a-stage",
    campaign_status: "not-a-status",
    delayed: "invalid",
    iranian: "yes",
  });

  assert.deepEqual(cleanPublicSearchParams(params), {
    q: "ÙØ§Ú©ØªÙˆØ±ÛŒÙ†Ùˆ",
    category: undefined,
    sort: undefined,
    view: undefined,
    iranian: undefined,
    free: undefined,
    trial: undefined,
    type: "products",
    content: undefined,
    kind: undefined,
    idea_stage: undefined,
    idea_preview: undefined,
    idea_testable: undefined,
    idea_collaboration: undefined,
    idea_risk: undefined,
    reward_type: undefined,
    campaign_status: undefined,
    campaign_funding: undefined,
    campaign_delivery: undefined,
    campaign_trust: undefined,
    delayed: undefined,
    status_group: undefined,
    access_type: undefined,
    reception: undefined,
  });
});

// The search page passes Next's `searchParams` record while the API route
// passes `URLSearchParams`. Both sources must clean to the same shape, or the
// server-rendered first page and the paginated fetches would disagree.
test("plain searchParams records clean exactly like URLSearchParams readers", () => {
  const record = { q: " rawag ", type: ["campaigns", "products"], sort: "newest", unknown: "ignored" };
  const reader = new URLSearchParams({ q: " rawag ", type: "campaigns", sort: "newest", unknown: "ignored" });

  assert.deepEqual(cleanPublicSearchParams(record), cleanPublicSearchParams(reader));
  assert.equal(cleanPublicSearchParams(record).type, "campaigns");
  assert.equal(cleanPublicSearchParams(record).q, "rawag");
  assert.deepEqual(parsePublicSearchPagination({ page: ["2"], pageSize: ["30"] }), { page: 2, pageSize: 30 });
});

test("public search pagination is finite and bounded", () => {
  assert.deepEqual(parsePublicSearchPagination(new URLSearchParams({ page: "abc", pageSize: "Infinity" })), { page: 1, pageSize: 60 });
  assert.deepEqual(parsePublicSearchPagination(new URLSearchParams({ page: "-20", pageSize: "500" })), { page: 1, pageSize: 100 });
  assert.deepEqual(parsePublicSearchPagination(new URLSearchParams({ page: "3.9", pageSize: "24.8" })), { page: 3, pageSize: 24 });
});

test("Persian and Arabic keyboard variants produce the same search term", async () => {
  const { normalizePublicSearchText } = await import("./normalization");
  const { cleanSearchGapQuery, cleanSearchGapCategory } = await import("./discovery-telemetry");

  assert.equal(normalizePublicSearchText("كوييز"), normalizePublicSearchText("کوییز"));
  assert.equal(normalizePublicSearchText("نرم‌افزار ۱۲۳"), normalizePublicSearchText("نرم افزار 123"));
  assert.equal(cleanSearchGapQuery("  كو‌یيز  "), "کو ییز");
  assert.equal(cleanSearchGapQuery("نشانی name@example.test"), null);
  assert.equal(cleanSearchGapQuery("تلفن ۰۹۱۲-۱۲۳-۴۵۶۷"), null);
  assert.equal(cleanSearchGapCategory("هوش مصنوعی"), "هوش مصنوعی");
  assert.equal(cleanSearchGapCategory("گونه دلخواه"), null);
});
