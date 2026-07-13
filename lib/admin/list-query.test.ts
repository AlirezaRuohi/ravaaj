import assert from "node:assert/strict";
import test from "node:test";
import { adminPaginationMeta, normalizeAdminPage, normalizeAdminPageSize, parseAdminListQuery } from "./list-query";

test("admin list query clamps page and page size", () => {
  assert.equal(normalizeAdminPage("-8"), 1);
  assert.equal(normalizeAdminPage("4"), 4);
  assert.equal(normalizeAdminPageSize(null, 24), 24);
  assert.equal(normalizeAdminPageSize("", 50), 50);
  assert.equal(normalizeAdminPageSize("2"), 8);
  assert.equal(normalizeAdminPageSize("1000"), 100);
});

test("admin list query rejects unknown sort and bounds search", () => {
  const params = new URLSearchParams({ q: "x".repeat(300), sort: "drop-table", page: "2", pageSize: "12" });
  const parsed = parseAdminListQuery(params, { allowedSorts: ["updated", "newest"], defaultSort: "updated" });
  assert.equal(parsed.q.length, 160);
  assert.equal(parsed.sort, "updated");
  assert.equal(parsed.page, 2);
  assert.equal(parsed.pageSize, 12);
});

test("pagination metadata is stable for empty and non-empty lists", () => {
  assert.deepEqual(adminPaginationMeta(0, 1, 12), {
    total: 0,
    page: 1,
    pageSize: 12,
    pageCount: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  });
  assert.equal(adminPaginationMeta(25, 2, 12).pageCount, 3);
  assert.equal(adminPaginationMeta(25, 2, 12).hasNextPage, true);
});
