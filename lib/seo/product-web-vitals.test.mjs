import test from "node:test";
import assert from "node:assert/strict";
import { CWV_THRESHOLDS, parsePageSpeedResult } from "./product-web-vitals.mjs";

test("field percentiles and lab estimates are distinct, INP is never inferred from TBT", () => {
  const r = parsePageSpeedResult({
    loadingExperience: { metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2400 }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 8 } } },
    originLoadingExperience: { metrics: { INTERACTION_TO_NEXT_PAINT: { percentile: 180 } } },
    lighthouseResult: { audits: { "total-blocking-time": { numericValue: 30 }, "largest-contentful-paint": { numericValue: 1250 } } },
  });
  assert.equal(r.field.values.LCP, 2400);
  assert.equal(r.verdict.LCP, "good");
  assert.equal(r.verdict.INP, "no URL-level field data");
  assert.equal(r.originField.values.INP, 180);
  assert.equal(r.lab.values.TBT, 30);
  assert.equal(r.lab.INP, undefined);
});
test("missing field CrUX data is not misreported as a score of zero", () => {
  const r = parsePageSpeedResult({ lighthouseResult: { audits: { "cumulative-layout-shift": { numericValue: 0 } } } });
  assert.equal(r.field.values.CLS, null);
  assert.equal(r.verdict.CLS, "no URL-level field data");
  assert.equal(r.lab.values.CLS, 0);
  assert.equal(CWV_THRESHOLDS.INP, 200);
});
