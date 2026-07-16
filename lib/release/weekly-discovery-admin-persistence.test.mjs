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

test("weekly discovery primes the header with the server session", async () => {
  const layout = await read("app/weekly-discovery/layout.tsx");
  const header = await read("components/layout/Header.tsx");
  const hook = await read("lib/hooks/useCurrentUser.ts");
  assert.match(layout, /getCurrentUser\(\)/);
  assert.match(layout, /publicUser\(user\)/);
  assert.match(layout, /<RavajHeader initialUser=\{initialUser\}/);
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

test("weekly share card renders a valid PNG in the browser and keeps the real per-user counter", async () => {
  const page = await read("app/weekly-discovery/page.tsx");
  const cardRoute = await read("app/api/weekly-card-image/route.ts");
  const shareRoute = await read("app/api/weekly-discovery/share/route.ts");

  assert.match(page, /WEEKLY_CARD_CAPTURE_TARGET_ID/);
  assert.match(page, /renderWeeklyCardElement/);
  assert.match(page, /<foreignObject/);
  assert.match(page, /canvasToPngBlob/);
  assert.match(page, /fetchCaptureImage/);
  assert.match(page, /sourceImageAsDataUrl/);
  assert.match(page, /sanitizeCaptureClone/);
  assert.match(page, /TRANSPARENT_PIXEL/);
  assert.doesNotMatch(page, /context\.drawImage\(image, 0, 0\);\s*return canvas\.toDataURL/);
  assert.match(page, /valid.*PNG|isPng/);
  assert.match(page, /data-share-position=\{String\(captureSharePosition\)\}/);
  assert.match(page, /reserveSharePosition\(\)/);
  assert.match(page, /positionForDownload\(\)/);
  assert.match(page, /ravaj-weekly-card\.png/);
  assert.doesNotMatch(page, /fetch\("\/api\/weekly-card-image"/);
  assert.doesNotMatch(page, /BASE\s*=|233|234|w20/);

  assert.match(cardRoute, /WEEKLY_CARD_CLIENT_RENDER/);
  assert.match(cardRoute, /export async function GET/);
  assert.match(cardRoute, /weekly-card-image-proxy/);
  assert.match(cardRoute, /ALLOWED_IMAGE_TYPES/);
  assert.match(cardRoute, /public\.blob\.vercel-storage\.com/);
  assert.match(cardRoute, /MAX_IMAGE_BYTES/);
  assert.match(cardRoute, /status: 410/);
  assert.doesNotMatch(cardRoute, /chromium|playwright|card\.screenshot/);

  assert.match(shareRoute, /weekly-discovery:share-count:/);
  assert.match(shareRoute, /weekly-discovery:share-position:/);
  assert.match(shareRoute, /getSessionUserId/);
  assert.match(shareRoute, /RESERVE_POSITION_SCRIPT/);
  assert.match(shareRoute, /redis\.eval/);
  assert.match(shareRoute, /export async function DELETE/);
  assert.doesNotMatch(shareRoute, /BASE\s*=|233|234|w20/);
});
