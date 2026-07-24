import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("weekly discovery survives partial database source failures", async () => {
  const source = await read("lib/data/weekly.ts");
  assert.match(source, /dbGetWeeklyDiscoverySnapshot/);
  assert.match(source, /captureSource\(/);
  assert.match(source, /select: weeklyProductSelect/);
  assert.match(source, /select: weeklyNeedSelect/);
  assert.match(source, /select: weeklyCampaignSelect/);
  assert.match(source, /primarySourcesAvailable/);
  assert.match(source, /WEEKLY_SOURCE_TIMEOUT_MS/);
  assert.match(source, /withSourceTimeout/);
  assert.match(source, /coverImage: true/);
  assert.match(source, /gallery: true/);
  assert.match(source, /resolveProductCover\(product\.coverImage, product\.gallery, meta\)/);
  assert.match(source, /image: metadataCover\(need\.metadata\)/);
});

test("weekly discovery loads live data through its client page without raw images", async () => {
  const page = await read("app/weekly-discovery/page.tsx");
  assert.match(page, /^"use client";/);
  assert.match(page, /fetch\("\/api\/weekly-discovery"\)/);
  assert.match(page, /setRealItems\(Array\.isArray\(d\.items\)/);
  assert.match(page, /setDisplayLimit\(Math\.floor\(nextLimit\)\)/);
  assert.match(page, /scheduleEffectTask\(\(\) =>/);
  assert.match(page, /<RuntimeImage/);
  assert.match(page, /id="weekly-card-export-target"/);
  assert.match(page, /overflow-x-clip/);
  assert.doesNotMatch(page, /max-w-\[129%\]|xl:max-w-none|xl:w-\[900px\]/);
  assert.doesNotMatch(page, /هفته ۲۰|۲۶ اردیبهشت تا ۱ خرداد ۱۴۰۴/);
  assert.doesNotMatch(page, /اشتراک واقعی این هفته|ببین این هفته چی ترکونده/);
  assert.match(page, /منتخب‌های این هفته را به اشتراک بگذار/);
});

test("weekly discovery uses the shared server-primed public header", async () => {
  const layout = await read("app/weekly-discovery/layout.tsx");
  const publicHeader = await read("components/layout/PublicHeader.tsx");
  const header = await read("components/layout/Header.tsx");
  const hook = await read("lib/hooks/useCurrentUser.ts");
  assert.match(layout, /components\/layout\/PublicHeader/);
  assert.match(layout, /<RavajHeader \/>/);
  assert.match(publicHeader, /getCurrentUser\(\)/);
  assert.match(publicHeader, /publicUser\(user\)/);
  assert.match(publicHeader, /<RavajHeader initialUser=\{initialUser\}/);
  assert.match(header, /useCurrentUser\(initialUser\)/);
  assert.match(hook, /useCurrentUser\(initialUser\?: CurrentUser \| null\)/);
  assert.match(hook, /initialSnapshot === undefined/);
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

test("weekly share card screenshots the designed HTML card with a serverless browser", async () => {
  const page = await read("app/weekly-discovery/page.tsx");
  const cardRoute = await read("app/api/weekly-card-image/route.ts");
  const shareRoute = await read("app/api/weekly-discovery/share/route.ts");
  const packageJson = await read("package.json");
  const nextConfig = await read("next.config.ts");

  assert.match(page, /fetchWeeklyCardImage/);
  assert.match(page, /data-weekly-card-ready/);
  assert.match(page, /isPngSignature/);
  assert.match(page, /reserveSharePosition\(\)/);
  assert.match(page, /positionForDownload\(\)/);
  assert.match(page, /ravaj-weekly-card\.png/);
  assert.doesNotMatch(page, /renderWeeklyCardCanvas|<foreignObject/);
  assert.doesNotMatch(page, /BASE\s*=|233|234|w20/);

  assert.match(cardRoute, /@sparticuz\/chromium/);
  assert.match(cardRoute, /playwright-core/);
  assert.match(cardRoute, /serverlessChromium\.executablePath\(\)/);
  assert.match(cardRoute, /dataset\.weeklyCardReady === "true"/);
  assert.match(cardRoute, /document\.fonts\?\.ready/);
  assert.match(cardRoute, /card\.screenshot\(/);
  assert.match(cardRoute, /"Content-Type": "image\/png"/);
  assert.match(cardRoute, /X-Weekly-Card-Renderer/);
  assert.match(cardRoute, /export const maxDuration = 60/);
  assert.doesNotMatch(cardRoute, /makeWeeklyCardSvg|foreignObject/);

  assert.match(packageJson, /"@sparticuz\/chromium": "149\.0\.0"/);
  assert.match(packageJson, /"playwright-core": "1\.61\.1"/);
  assert.match(nextConfig, /serverExternalPackages: \["@sparticuz\/chromium"\]/);

  assert.match(shareRoute, /weekly-discovery:share-count:/);
  assert.match(shareRoute, /weekly-discovery:share-position:/);
  assert.match(shareRoute, /getSessionUserId/);
  assert.match(shareRoute, /RESERVE_POSITION_SCRIPT/);
  assert.match(shareRoute, /redis\.eval/);
  assert.match(shareRoute, /export async function DELETE/);
  assert.doesNotMatch(shareRoute, /BASE\s*=|233|234|w20/);
});
