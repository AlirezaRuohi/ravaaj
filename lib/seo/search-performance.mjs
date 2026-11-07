const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function utcDate(value) {
  if (!DATE_RE.test(value)) throw new Error("Expected an ISO date (YYYY-MM-DD)");
  const time = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) throw new Error("Invalid date");
  return time;
}

function dateOffset(date, days) {
  return new Date(utcDate(date) + days * 86400000).toISOString().slice(0, 10);
}

function cleanPage(page) {
  if (typeof page !== "string") return null;
  try {
    const url = new URL(page);
    if (url.protocol !== "https:" || !["www.ravaaj.ir", "ravaaj.ir"].includes(url.hostname)) return null;
    return url.pathname;
  } catch {
    return null;
  }
}

function summarizePeriod(rows, start, end, scope) {
  let clicks = 0, impressions = 0, weightedPosition = 0;
  const dates = new Set();
  const pages = new Set();
  for (const row of rows) {
    if (typeof row.date !== "string" || row.date < start || row.date > end) continue;
    const path = cleanPage(row.page);
    if (!path || (scope === "products" && !path.startsWith("/products/"))) continue;
    const imps = Number(row.impressions);
    const clicksValue = Number(row.clicks);
    const pos = Number(row.position);
    if (![imps, clicksValue, pos].every(Number.isFinite) || imps < 0 || clicksValue < 0 || clicksValue > imps || pos < 0) continue;
    clicks += clicksValue;
    impressions += imps;
    weightedPosition += pos * imps;
    dates.add(row.date);
    pages.add(path);
  }
  return {
    start, end, clicks, impressions,
    ctr: impressions > 0 ? clicks / impressions : null,
    averagePosition: impressions > 0 ? weightedPosition / impressions : null,
    observedDays: dates.size,
    observedPages: pages.size,
    lowSample: impressions < 30,
  };
}

/** A Search Console export is a set of daily URL rows (not a random preview fixture). */
export function buildSearchPerformanceReport(rows, endDate) {
  utcDate(endDate);
  if (!Array.isArray(rows)) throw new Error("Search Console rows must be an array");
  const windows = Object.fromEntries(["site", "products"].map((scope) => [
    scope,
    Object.fromEntries([7, 28].map((days) => {
      const start = dateOffset(endDate, 1 - days);
      const previousEnd = dateOffset(start, -1);
      const previousStart = dateOffset(previousEnd, 1 - days);
      const current = summarizePeriod(rows, start, endDate, scope);
      const previous = summarizePeriod(rows, previousStart, previousEnd, scope);
      return [days, {
        current, previous,
        clicksDelta: previous.impressions > 0 ? current.clicks - previous.clicks : null,
        impressionsDelta: previous.impressions > 0 ? current.impressions - previous.impressions : null,
        comparisonAvailable: previous.impressions > 0,
      }];
    })),
  ]));
  return { endDate, dataSource: "Google Search Console (daily page rows)", windows };
}

export function renderSearchPerformanceMarkdown(report) {
  const f = (n, digits = 1) => n == null ? "ناموجود" : Number(n).toLocaleString("fa-IR", { maximumFractionDigits: digits });
  const lines = [
    "# گزارش Search Console رواج",
    "",
    `منبع: دادهٔ واقعی Search Console؛ آخرین روز کامل: ${report.endDate}`,
    "",
    "| دامنه | بازه | کلیک | نمایش | CTR | جایگاه میانگین وزنی | روزهای دارای داده | مقایسهٔ دوره قبل |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |",
  ];
  for (const [scope, group] of Object.entries(report.windows)) {
    for (const days of [7, 28]) {
      const item = group[days];
      const { current, previous } = item;
      const comparison = item.comparisonAvailable
        ? `نمایش ${f(previous.impressions, 0)} ← ${f(current.impressions, 0)}؛ کلیک ${f(previous.clicks, 0)} ← ${f(current.clicks, 0)}`
        : "نامعتبر/بدون نمایش در دوره قبل";
      lines.push(`| ${scope === "site" ? "کل سایت" : "جزئیات محصولات"} | ${days} روز | ${f(current.clicks, 0)} | ${f(current.impressions, 0)} | ${current.ctr == null ? "ناموجود" : f(current.ctr * 100) + "٪"} | ${f(current.averagePosition, 2)} | ${f(current.observedDays, 0)} | ${comparison} |`);
    }
  }
  lines.push("", "> نمونه‌های کمتر از ۳۰ نمایش برای نتیجه‌گیری دربارهٔ رشد یا افت رتبه کافی نیستند. «بدون داده» به معنی «صفر واقعی» یا «ایندکس‌نشده» نیست.");
  return lines.join("\n") + "\n";
}
