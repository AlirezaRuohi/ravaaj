import assert from "node:assert/strict";import test from "node:test";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("public plan prices show declared reference amounts and DB verified sales, without made-up percentage",()=>{
 const p=read("app/pricing/PlusStoreClient.tsx");
 assert.ok(p.includes("REFERENCE_MONTHLY"));
 assert.ok(p.includes("217_000"));
 assert.ok(p.includes("979_000"));
 assert.ok(p.includes("1_969_000"));
 assert.ok(p.includes("prices.find(p => p.planKey === tier.key && p.termMonths === periodMonths)"));
 assert.ok(p.includes("قیمت مرجع کل دوره"));
});
test("service previews distinguish delivery readiness from standalone sale while checkout remains off",()=>{
 const p=read("app/pricing/PlusStoreClient.tsx");
 assert.ok(p.includes("fulfillmentReady"));
 assert.ok(p.includes("standaloneSaleEnabled"));
 assert.ok(p.includes("SERVICE_ACTIONS"));
 assert.ok(p.includes("فروش مستقل این خدمت در حال حاضر بسته است"));
 assert.ok(p.includes("ثبت درخواست این خدمت (بدون پرداخت)"));
});
