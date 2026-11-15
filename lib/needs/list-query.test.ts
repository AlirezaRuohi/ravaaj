import assert from "node:assert/strict";
import test from "node:test";
import { pageNeedList, parseNeedListQuery } from "./list-query";

const items = Array.from({ length: 125 }, (_, index) => ({ slug: `n${index}`, title: index === 124 ? "نیاز ویژه" : `نیاز ${index}`,
  description: "توضیح", category: index % 2 ? "سایر" : "ابزار دیجیتال", publicNeedBadge: index % 2 ? "بدون راه‌حل" : "در حال ساخت",
  supportCount: index, readyCount: index, collectedAmount: index, rankScore: index, createdAt: new Date(index * 1000).toISOString() }));

test("pagination retains every need and search reaches beyond the first page", () => {
  const slugs: string[] = [];
  for (let page = 1; page <= 11; page++) slugs.push(...pageNeedList(items, { page, limit: 12 }).needs.map((item) => item.slug));
  assert.equal(new Set(slugs).size, 125); assert.equal(slugs.length, 125);
  assert.deepEqual(pageNeedList(items, { q: "ویژه" }).needs.map((item) => item.slug), ["n124"]);
});

test("combined filters, sorting, owner previews and total counts agree", () => {
  const owner = { ...items[0], slug: "private-owner", isOwner: true, visibility: "owner_only", supportCount: -1 };
  const result = pageNeedList([...items, owner], { category: "ابزار دیجیتال", statuses: ["در حال ساخت"], sort: "support", limit: 3 });
  assert.equal(result.needs[0].slug, "private-owner");
  assert.equal(result.needs[1].slug, "n124"); assert.equal(result.pagination.total, 64);
  assert.deepEqual(new Set(result.availableStatuses), new Set(["در حال ساخت", "بدون راه‌حل"]));
});

test("invalid page sizes are bounded and an empty result still has one valid page", () => {
  const query = parseNeedListQuery(new URLSearchParams("page=Infinity&limit=100000&q=" + "a".repeat(500)));
  const result = pageNeedList(items, query);
  assert.equal(result.needs.length, 0); assert.equal(result.pagination.page, 1);
  assert.equal(result.pagination.limit, 60); assert.equal(query.q?.length, 200);
  assert.equal(pageNeedList(items, { limit: NaN, page: -5 }).needs.length, 12);
});

test("solution labels do not invent public badges or filter options", () => {
  const result = pageNeedList([{ ...items[0], publicNeedBadge: undefined, solutionStatus: "در حال ساخت" }]);
  assert.deepEqual(result.availableStatuses, []);
  assert.equal(pageNeedList(result.needs, { statuses: ["در حال ساخت"] }).pagination.total, 0);
});
