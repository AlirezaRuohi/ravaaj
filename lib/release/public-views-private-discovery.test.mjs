import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const ranked = read("../../app/ranking/RankingClient.tsx");
const archive = read("../../app/ranking/RankingHistory.tsx");
const rankingPage = read("../../app/ranking/page.tsx");
const weekly = read("../../app/weekly-discovery/WeeklyDiscoveryClient.tsx");
const weeklyPage = read("../../app/weekly-discovery/page.tsx");
const weeklyApi = read("../../app/api/weekly-discovery/route.ts");
const historyApi = read("../../app/api/ranking-history/route.ts");
const publicMetric = read("../data/public-discovery-metrics.ts");
const searchTypes = read("../search-types.ts");
const query = read("../search/query-params.ts");
const search = read("../data/public-search.ts");
const searchUi = read("../../components/ravaj-search-page.tsx");
const searchUtils = read("../../components/ravaj-search/utils.tsx");
const searchConfig = read("../../components/ravaj-search/config.tsx");
const weeklyServer = read("../data/weekly.ts");

test("public ranking and archive show engagement and conversations, not visit totals", () => {
  assert.doesNotMatch(ranked, /\bitem\.views\b|views: number|label="بازدید"|بازدید<\/span>/);
  assert.match(ranked, /<MiniStat label="گفت‌وگو" value=\{compact\(item\.comments\)\}/);
  assert.match(ranked, /<MiniStat label="تعامل" value=\{compact\(item\.likes\)\}/);
  assert.match(ranked, /mode === "engagement" \? "اقدام جدی" : metric\.label/);
  assert.doesNotMatch(archive, /item\.views|\bEye\b|views: item\.views/);
  assert.match(archive, /\{compact\(item\.likes\)\} تعامل/);
  assert.match(rankingPage, /publicWeeklyItems\(snapshot\.items\)/);
});

test("weekly public cards and downloadable images never reveal visit totals", () => {
  assert.doesNotMatch(weekly, /item\.views|views: number|<Eye\b|بازدید/);
  assert.match(weekly, /<CardStat icon=\{Trophy\} value=\{fa\(Math\.round\(item\.score\)\)\} label="امتیاز هفته"/);
  assert.match(weekly, /<CardStat icon=\{MessageCircle\} value=\{fa\(item\.comments\)\} label="گفت‌وگو"/);
  assert.match(weekly, /<ExportMetric icon=\{MessageCircle\} label="گفت‌وگو" value=\{fa\(item\.comments\)\}/);
  assert.match(weekly, /<MessageCircle className="h-3\.5 w-3\.5" \/>\{fa\(item\.comments\)\}/);
  assert.doesNotMatch(weeklyPage, /ViewAction|item\.views/);
  assert.match(weeklyPage, /CommentAction/);
  assert.match(weeklyPage, /publicWeeklyItems\(snapshot\.items\)/);
});

test("server public projections remove views after score and rank computations", () => {
  assert.match(publicMetric, /export type PublicWeeklyDiscoveryItem = Omit<WeeklyDiscoveryItem, "views">/);
  assert.match(publicMetric, /items\.map\(\(\{ views: _privateViews, \.\.\.item \}\) => item\)/);
  assert.match(publicMetric, /items: publicWeeklyItems\(week\.items\)/);
  assert.match(weeklyApi, /items: publicWeeklyItems\(snapshot\.items\)/);
  assert.match(historyApi, /weeks: publicRankingWeeks\(weeks\)/);
  assert.match(weeklyServer, /const viewPoints = Math\.log1p/);
  assert.match(weeklyServer, /const engagementPoints =/);
});

test("search uses engagement sorting and does not serialize product viewCount", () => {
  assert.match(searchConfig, /\{ key: "engagement", label: "بیشترین تعامل" \}/);
  assert.match(searchTypes, /\| "engagement"/);
  assert.match(query, /sort: pickString\(source, "sort"\) === "views" \? "engagement"/);
  assert.match(search, /if \(sort === "engagement"\) return Prisma\.sql\`popularity DESC/);
  assert.doesNotMatch(search, /viewCount: true|p\."viewCount"|views: p\.viewCount|views: n\.wantsCount|views: c\.supporterCount/);
  assert.match(searchUi, /if \(sort === "engagement"\) return b\.item\.popularity - a\.item\.popularity/);
  assert.match(searchUtils, /key: "engagement"/);
  assert.match(searchUtils, /value: numberFa\.format\(item\.popularity\)/);
  assert.doesNotMatch(searchUtils, /item\.views|label: "بازدید"/);
});
