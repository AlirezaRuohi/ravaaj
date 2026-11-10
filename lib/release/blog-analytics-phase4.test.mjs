import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const read=p=>readFileSync(new URL(`../../${p}`,import.meta.url),"utf8");

test("phase 4 migration is private and deduplicates valid daily visits",()=>{
 const sql=read("prisma/migrations/20261107003000_article_analytics_phase4/migration.sql");
 const schema=read("prisma/schema.prisma");
 assert.match(sql,/CREATE UNIQUE INDEX "article_analytics_visits_articleId_visitorHash_day_key"/);
 assert.match(sql,/ENABLE ROW LEVEL SECURITY/);
 assert.match(sql,/REVOKE ALL ON TABLE/);
 assert.doesNotMatch(sql,/"ipAddress"|\brawIp\b|\buserAgent\b/);
 assert.match(schema,/model ArticleAnalyticsVisit/);
});
test("public tracker activates after five visible seconds, without SSR, and reports engagement",()=>{
 const page=read("app/blog/[slug]/page.tsx");
 const client=read("components/blog/ArticleReadingTracker.tsx");
 assert.match(page,/ArticleReadingTracker articleId=/);
 assert.match(client,/visibleMs>=5000/);
 assert.match(client,/visibilitychange/);
 assert.match(client,/sendBeacon/);
 assert.match(client,/internal_click/);
 assert.match(client,/data-article-reading-body/);
});
test("ingest route protects traffic and never counts nonpublic articles",()=>{
 const api=read("app/api/blog/analytics/[id]/route.ts");
 const service=read("lib/blog/article-analytics.ts");
 assert.match(api,/isAutomatedArticleRequest/);
 assert.match(api,/isSameOriginAnalyticsRequest/);
 assert.match(api,/readBoundedJsonObject/);
 assert.match(api,/consumeRateLimit/);
 assert.match(api,/httpOnly:true/);
 assert.match(service,/isArticlePublic/);
 assert.match(service,/skipDuplicates:true/);
 assert.match(service,/COUNT\(DISTINCT/);
});
test("admin dashboard is permission protected and shows real data",()=>{
 const api=read("app/api/admin/blog/analytics/route.ts");
 const dashboard=read("components/blog/ArticleAnalyticsDashboard.tsx");
 const list=read("app/blog-admin/_components/BlogAdminClient.tsx");
 assert.match(api,/getAdminSession/);
 assert.match(api,/articles\.view/);
 for(const name of ["views24","views7","views30","uniqueVisitors30","completionRate30","internalClicks30","sources","topArticles"])assert.ok(dashboard.includes(name),name);
 assert.match(list,/article\.views30/);
 assert.match(dashboard,/ravaaj-article-views-30d\.csv/);
});
