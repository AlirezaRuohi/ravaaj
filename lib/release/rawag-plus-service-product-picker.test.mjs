import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("service requests validate product on server and fill title from database",()=>{
  const route=read("app/api/me/services/route.ts");
  assert.ok(route.includes("SERVICE_ORDER_PRODUCT_REQUIRED.has(addon.id)"));
  assert.ok(route.includes('product.status !== "published"'));
  assert.ok(route.includes("productTitle:product?.title??null"));
});
test("product picker is abortable and paginates authorized records",()=>{
  const route=read("app/api/me/services/eligible-products/route.ts");
  const client=read("components/services/ServiceProductPicker.tsx");
  assert.ok(route.includes("getWorkspaceMembership"));
  assert.ok(route.includes("ReviewStatus.published"));
  assert.ok(route.includes("(page-1)*20"));
  assert.ok(client.includes("new AbortController"));
  assert.ok(client.includes("setPage(p=>p+1)"));
});
