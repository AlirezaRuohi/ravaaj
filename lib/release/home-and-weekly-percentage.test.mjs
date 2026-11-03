import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");

test("weekly discovery labels normalized activity index rather than uncapped growth", () => {
  const weekly = read("lib/data/weekly.ts");
  const client = read("app/weekly-discovery/WeeklyDiscoveryClient.tsx");
  assert.match(weekly, /computeWeeklyActivityTrend\(rawScore, previousRawScore\)/);
  assert.doesNotMatch(weekly, /growthPercent\(rawScore, previousRawScore\)/);
  const history = read("lib/data/ranking-history.ts");
  const historyUI = read("app/ranking/RankingHistory.tsx");
  assert.match(history, /computeWeeklyActivityTrend\(current, previous\)/);
  assert.match(history, /ranking-history-v2/);
  assert.match(historyUI, /growthTrend: item\.growthTrend \?\? "unknown"/);
  const rankingClient = read("app/ranking/RankingClient.tsx");
  const rankingPage = read("app/ranking/page.tsx");
  assert.match(rankingClient, /activityTrendRank\(b\) - activityTrendRank\(a\)/);
  assert.match(rankingClient, /شاخص رشد نسبی/);
  assert.match(rankingClient, /item\.growthTrend === "down"/);
  assert.doesNotMatch(rankingClient, /item\.growth > 0 \? "\+" : ""/);
  assert.match(rankingPage, /growthTrend: "unknown"/);
  assert.match(client, /item\.growthTrend === "new"/);
  assert.match(client, /شاخص تغییر فعالیت از ۰ تا ۱۰۰/);
  assert.match(client, /Math\.min\(100, Math\.max\(0, Math\.round\(item\.growth\)\)\)/);
  assert.doesNotMatch(client, /growthLabel\(item\.growth\)/);
});

test("home page uses a bounded relative index, not a plus-marked growth rate", () => {
  const home = read("components/Sections/RecommendedProductsSection.tsx");
  const ranking = read("lib/data/ranking.ts");
  const campaign = read("components/Sections/HamrahiHighlightsSection.tsx");
  const cms = read("lib/data/homepage-cms.ts");
  assert.match(home, /شاخص رشد/);
  assert.match(home, /Math\.max\(0, Math\.min\(100, Math\.round\(rawGrowthIndex\)\)\)/);
  assert.doesNotMatch(home, /\+\$\{Math\.max\(0, Math\.min\(100, growthPercent\)\)\}%/);
  assert.match(ranking, /maxScore > 0 && item\.score > 0/);
  assert.match(campaign, /Math\.max\(0, Math\.min\(100, Math\.round/);
  assert.match(cms, /value <= 0 \|\| value > 100/);
});
