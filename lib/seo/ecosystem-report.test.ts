import assert from "node:assert/strict";
import test from "node:test";
import { buildEcosystemReport, REPORT_ROW_LIMIT, type ReportProductRow, type ReportNeedRow } from "./ecosystem-report";
const date = new Date("2026-12-09T00:00:00Z");
const p: ReportProductRow = { slug: "p", title: "محصول واقعی", status: "published", kind: "saas", category: "بازاریابی و فروش", description: "ابزاری برای مدیریت سرنخ‌های فروش با توضیح روشن درباره کاربرد و امکانات آن.", tagline: null, metadata: {}, publishedAt: new Date("2026-11-03T00:00:00Z") };
const n: ReportNeedRow = { slug: "n", title: "نیاز واقعی", status: "approved", category: null, contentKind: "need", metadata: {}, publishedAt: null };
test("report excludes hidden, fixtures, non-digital and duplicates; categories reconcile", () => {
  const report = buildEcosystemReport([p, p, {...p,slug:"draft",status:"draft"},{...p,slug:"hidden",metadata:{allowPublic:"false"}},{...p,slug:"noindex",metadata:{seoNoIndex:true}},{...p,slug:"fixture",title:"محصول — نمونه آزمایشی"},{...p,slug:"physical",kind:"physical"},{...p,slug:"other",category:null,publishedAt:null}], [n,n,{...n,slug:"private",metadata:{allowPublic:false}},{...n,slug:"string-private",metadata:{allowPublic:"false"}},{...n,slug:"removed",status:"removed"},{...n,slug:"other-kind",contentKind:"idea"}], date)!;
  assert.equal(report.products,2); assert.equal(report.needs,1);
  assert.equal(report.categories.reduce((sum,row)=>sum+row.count,0),2);
  assert.equal(report.categories.find(row=>row.key==="other")?.count,1);
  assert.equal(report.productsWithoutPublicationDate,1); assert.equal(report.needsWithoutPublicationDate,1);
  assert.deepEqual(report.months.map(row=>[row.month,row.products]), [["2026-09",0],["2026-10",0],["2026-11",1]]);
});
test("no partial totals if row ceiling exceeded; current month not included", () => {
  assert.equal(buildEcosystemReport(Array(REPORT_ROW_LIMIT+1).fill(p), [], date),null);
  const report = buildEcosystemReport([{...p,publishedAt:date}],[],date)!;
  assert.equal(report.products,1); assert.equal(report.months.reduce((sum,row)=>sum+row.products,0),0);
});
