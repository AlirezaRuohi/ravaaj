import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("weekly discovery uses real weekly signals with bounded cached aggregation", async () => {
  const source = await read("lib/data/weekly.ts");
  const period = await read("lib/data/weekly-period.ts");
  const settings = await read("lib/data/weekly-discovery-settings.ts");
  const indexMigration = await read("prisma/migrations/20260831183000_weekly_discovery_time_indexes/migration.sql");

  assert.match(source, /dbGetWeeklyDiscoverySnapshot/);
  assert.match(source, /unstable_cache/);
  assert.match(source, /WEEKLY_CACHE_SECONDS = 5 \* 60/);
  assert.match(source, /analytics_events/);
  assert.match(source, /entity_interactions/);
  assert.match(source, /reactions/);
  assert.match(source, /discussions/);
  assert.match(source, /campaign_orders/);
  assert.match(source, /"createdAt" >= \$\{startAt\}/);
  assert.match(source, /previousAsOf/);
  assert.match(source, /rawActivityScore/);
  assert.match(source, /typeNormalizedScores/);
  assert.match(source, /computeWeeklyActivityTrend/);
  assert.match(source, /weekly-discovery-ranking-v3/);
  assert.match(source, /score: scoreByCandidate/);
  assert.match(source, /captureSource\(/);
  assert.match(source, /primarySourcesAvailable/);
  assert.match(source, /WEEKLY_SOURCE_TIMEOUT_MS/);
  assert.match(source, /resolveProductCover\(product\.coverImage, product\.gallery, meta\)/);
  assert.match(source, /image: metadataCover\(need\.metadata\)/);
  assert.doesNotMatch(source, /viewCount: true|reactionCount: true|saveCount: true|supporterCount: true|wantsCount: true|followerCount: true/);

  assert.match(period, /getCurrentWeeklyWindow/);
  assert.match(period, /Asia\/Tehran/);
  assert.match(period, /tehranMidnightUtc/);
  assert.match(period, /previousStartAt/);

  assert.match(settings, /unstable_cache/);
  assert.match(settings, /weekly-discovery-settings-v2/);
  assert.match(settings, /revalidateTag\("weekly-discovery-settings", "max"\)/);

  assert.match(indexMigration, /USING BRIN/);
  assert.match(indexMigration, /analytics_events/);
  assert.match(indexMigration, /entity_interactions/);
  assert.match(indexMigration, /campaign_orders/);
});

test("weekly discovery is server-rendered once and hydrates a single client implementation", async () => {
  const page = await read("app/weekly-discovery/page.tsx");
  const client = await read("app/weekly-discovery/WeeklyDiscoveryClient.tsx");
  const api = await read("app/api/weekly-discovery/route.ts");

  assert.doesNotMatch(page, /^"use client";/);
  assert.match(page, /dbGetWeeklyDiscoverySnapshot\(\)/);
  assert.match(page, /getWeeklyDiscoverySettings\(\)/);
  assert.match(page, /<WeeklyDiscoveryClient/);
  assert.match(page, /initialItems=\{initialItems\}/);
  assert.match(page, /visibleInitialItems = initialItems\.slice\(0, settings\.displayLimit\)/);
  assert.match(page, /serializeJsonLd\(weeklyDiscoveryJsonLd\(visibleInitialItems\)\)/);
  assert.match(page, /numberOfItems: items\.length/);
  assert.doesNotMatch(page, /fetch\("\/api\/weekly-discovery"\)/);

  assert.match(client, /^"use client";/);
  assert.match(client, /initialItems: WeeklyItem\[\]/);
  assert.match(client, /reloadToken === 0/);
  assert.match(client, /b\.score - a\.score/);
  assert.match(client, /initialDegraded/);
  assert.match(client, /بخشی از منابع آماری این هفته/);
  assert.match(client, /<RuntimeImage/);
  assert.match(client, /renderWeeklyCardImage/);
  assert.match(client, /await import\("html-to-image"\)/);
  assert.doesNotMatch(client, /weeklyDiscoveryJsonLd/);

  assert.match(api, /Cache-Control/);
  assert.match(api, /generatedAt/);
  assert.match(api, /failedSources/);
});

test("weekly discovery uses the shared cache-safe public header", async () => {
  const layout = await read("app/weekly-discovery/layout.tsx");
  const publicHeader = await read("components/layout/PublicHeader.tsx");
  const header = await read("components/layout/Header.tsx");
  const hook = await read("lib/hooks/useHeaderUser.ts");
  assert.match(layout, /components\/layout\/PublicHeader/);
  assert.match(layout, /<RavajHeader \/>/);
  assert.match(publicHeader, /<RavajHeader \/>/);
  assert.doesNotMatch(publicHeader, /getCurrentUser|publicUser|cookies\(|next\/headers/);
  assert.match(header, /useHeaderUser\(initialUser\)/);
  assert.match(hook, /useHeaderUser\(initialUser\?: HeaderUser \| null\)/);
  assert.match(hook, /initialSnapshot === undefined/);
  assert.match(hook, /fetch\("\/api\/auth\/header"/);
});

test("admin writes return actionable database errors and ship a repair migration", async () => {
  const route = await read("app/api/admin/[[...route]]/route.ts");
  const migration = await read("prisma/migrations/20260715233000_repair_admin_persistence_schema/migration.sql");
  assert.match(route, /ADMIN_DATABASE_SCHEMA_OUTDATED/);
  assert.match(route, /Admin request failed/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "admin_records"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "admin_audit_logs"/);
  assert.match(migration, /admin_records_entity_recordId_key/);
});

test("weekly share card captures its rich DOM preview and legacy Chromium rendering stays retired", async () => {
  const client = await read("app/weekly-discovery/WeeklyDiscoveryClient.tsx");
  const cardRoute = await read("app/api/weekly-card-image/route.ts");
  const shareRoute = await read("app/api/weekly-discovery/share/route.ts");
  const nextConfig = await read("next.config.ts");

  assert.match(client, /renderWeeklyCardImage/);
  assert.match(client, /toBlob\(target, \{/);
  assert.match(client, /getElementById\("weekly-card-export-target"\)/);
  assert.match(client, /ravaaj-weekly-discovery\.png/);
  assert.doesNotMatch(client, /fetch\("\/api\/weekly-card-image"/);

  assert.match(cardRoute, /WEEKLY_CARD_SERVER_RENDER_RETIRED/);
  assert.match(cardRoute, /status: 410/);
  assert.doesNotMatch(cardRoute, /@sparticuz\/chromium|playwright-core|screenshot\(/);
  assert.doesNotMatch(nextConfig, /serverExternalPackages|outputFileTracingIncludes|weekly-card-image/);

  assert.match(shareRoute, /weekly-discovery:share-count:/);
  assert.match(shareRoute, /weekly-discovery:share-position:/);
  assert.match(shareRoute, /getSessionUserId/);
  assert.match(shareRoute, /RESERVE_POSITION_SCRIPT/);
  assert.match(shareRoute, /redis\.eval/);
  assert.match(shareRoute, /export async function DELETE/);
});

test("weekly discovery hero clears the shared sticky public header on desktop", async () => {
  const weekly = await read("app/weekly-discovery/WeeklyDiscoveryClient.tsx");
  const header = await read("components/layout/Header.tsx");
  const layout = await read("app/weekly-discovery/layout.tsx");
  const globals = await read("app/globals.css");

  assert.match(header, /sticky top-0 z-50/);
  assert.match(header, /\bh-\[var\(--site-header-height\)\]/);
  assert.match(globals, /@media \(width >= 80rem\) \{\s*:root \{\s*--site-header-height: 84px;/);
  assert.match(layout, /<RavajHeader \/>/);
  assert.match(weekly, /id="weekly-discovery-page"[\s\S]*?className="[^"]*pt-20[^"]*md:pt-20[^"]*lg:pt-24 xl:pt-24"/);
  assert.doesNotMatch(weekly, /lg:pt-24 xl:pt-10/);
  assert.doesNotMatch(weekly, /lg:pt-24 xl:pt-28/);
  assert.match(weekly, /id="weekly-card-export-target" className="w-\[960px\]"/);
  assert.match(weekly, /data-weekly-export-mount[^>]*h-0 w-0 overflow-hidden/);
  assert.match(weekly, /aria-label="خروجی کارت اشتراک جعبه کشف هفتگی" className="[^"]*p-0"/);
});
