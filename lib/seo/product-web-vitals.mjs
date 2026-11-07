/** Pure parser for a PageSpeed Insights v5 response. Field and lab are never conflated. */
export const CWV_THRESHOLDS = Object.freeze({ LCP: 2500, INP: 200, CLS: 0.1 });

function fieldMetric(data, name) {
  const node = data?.metrics?.[name];
  const percentile = node?.percentile;
  // PSI v5 returns CLS hundredths (e.g. percentile=8 means CLS=0.08).\n  return typeof percentile === "number" && Number.isFinite(percentile)\n    ? (name === "CUMULATIVE_LAYOUT_SHIFT_SCORE" ? percentile / 100 : percentile) : null;
}

const asNumber = (value) => typeof value === "number" && Number.isFinite(value) ? value : null;

export function parsePageSpeedResult(psi) {
  if (!psi || typeof psi !== "object") throw new Error("A PageSpeed Insights JSON response is required");
  const field = psi.loadingExperience;
  const originField = psi.originLoadingExperience;
  const audits = psi.lighthouseResult?.audits || {};
  const fieldValues = {
    LCP: fieldMetric(field, "LARGEST_CONTENTFUL_PAINT_MS"),
    INP: fieldMetric(field, "INTERACTION_TO_NEXT_PAINT"),
    CLS: fieldMetric(field, "CUMULATIVE_LAYOUT_SHIFT_SCORE"),
  };
  const originValues = {
    LCP: fieldMetric(originField, "LARGEST_CONTENTFUL_PAINT_MS"),
    INP: fieldMetric(originField, "INTERACTION_TO_NEXT_PAINT"),
    CLS: fieldMetric(originField, "CUMULATIVE_LAYOUT_SHIFT_SCORE"),
  };
  const lab = {
    LCP: asNumber(audits["largest-contentful-paint"]?.numericValue),
    CLS: asNumber(audits["cumulative-layout-shift"]?.numericValue),
    TBT: asNumber(audits["total-blocking-time"]?.numericValue),
  };
  // Lighthouse doesn't measure real-user INP. A lab TBT value is NOT INP.
  const fieldAvailable = Object.values(fieldValues).some((value) => value !== null);
  return {
    page: psi.id || psi.lighthouseResult?.finalUrl || null,
    measuredAt: psi.analysisUTCTimestamp || null,
    field: { source: fieldAvailable ? "CrUX URL field data" : "not available", values: fieldValues },
    originField: { source: Object.values(originValues).some((v) => v !== null) ? "CrUX origin field data" : "not available", values: originValues },
    lab: { source: psi.lighthouseResult ? "Lighthouse simulated lab" : "not available", values: lab },
    verdict: Object.fromEntries(Object.entries(CWV_THRESHOLDS).map(([metric, limit]) =>
      [metric, fieldValues[metric] === null ? "no URL-level field data" : fieldValues[metric] <= limit ? "good" : "needs improvement"])),
  };
}
