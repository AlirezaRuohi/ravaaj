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

test("weekly discovery renders server data first and keeps bounded retry states", async () => {
  const page = await read("app/weekly-discovery/page.tsx");
  const client = await read("app/weekly-discovery/WeeklyDiscoveryClient.tsx");
  assert.match(page, /dbGetWeeklyDiscoverySnapshot/);
  assert.match(page, /INITIAL_WEEKLY_DISCOVERY_TIMEOUT_MS/);
  assert.match(page, /initialItems=\{initial\.items\}/);
  assert.match(page, /initialError=\{initial\.error\}/);
  assert.match(client, /reloadToken === 0/);
  assert.match(client, /setLoadError\(/);
  assert.match(client, /جعبه کشف بارگذاری نشد/);
  assert.match(client, /تلاش دوباره/);
  assert.match(client, /هنوز مورد منتشرشده‌ای برای این هفته وجود ندارد/);
  assert.match(client, /WEEKLY_DISCOVERY_LOAD_TIMEOUT_MS/);
  assert.match(client, /دریافت اطلاعات بیش از حد طول کشید/);
  assert.match(client, /overflow-x-clip/);
  assert.doesNotMatch(client, /max-w-\[129%\]/);
  assert.match(client, /onError=\{\(\) => setFailedImageUrl\(item\.image\)\}/);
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

test("weekly share card generates a real image from live weekly data", async () => {
  const page = await read("app/weekly-discovery/page.tsx");
  const client = await read("app/weekly-discovery/WeeklyDiscoveryClient.tsx");
  const cardRoute = await read("app/api/weekly-card-image/route.ts");
  const shareRoute = await read("app/api/weekly-discovery/share/route.ts");
  const period = await read("lib/data/weekly-period.ts");

  assert.match(page, /items: snapshot\.items,/);
  assert.match(page, /initialPeriod=\{initial\.period\}/);
  assert.match(client, /realItems\.reduce\(\(sum, item\) => sum \+ item\.likes, 0\)/);
  assert.match(client, /document\.createElement\("canvas"\)/);
  assert.match(client, /canvas\.toBlob/);
  assert.match(client, /context\.direction = "rtl"/);
  assert.match(client, /Noto Sans Arabic/);
  assert.match(client, /ravaj-weekly-card\.png/);
  assert.match(client, /shareCount: shareCount \?\? 0/);
  assert.match(client, /viewerRank,/);
  assert.match(client, /alreadyShared,/);
  assert.match(client, /تو <span className=\"text-violet-700\">\{fa\(viewerRank\)\}مین<\/span> نفری هستی/);
  assert.doesNotMatch(client, /BASE = 233|\b234\b|هفته ۲۰/);
  assert.match(cardRoute, /normalizePayload/);
  assert.match(cardRoute, /payload\.topThree\[0\]/);
  assert.match(cardRoute, /payload\.totalLikes/);
  assert.doesNotMatch(cardRoute, /import\("sharp"\)/);
  assert.match(cardRoute, /image\/svg\+xml/);
  assert.match(cardRoute, /Noto Sans Arabic/);
  assert.match(shareRoute, /weekly-discovery:share-count:\$\{period\.key\}/);
  assert.match(shareRoute, /weekly-discovery:share-rank:/);
  assert.match(shareRoute, /VISITOR_COOKIE/);
  assert.match(shareRoute, /getSessionUserId/);
  assert.match(shareRoute, /redis\.incr\(key\)/);
  assert.doesNotMatch(shareRoute, /BASE\s*=|w20/);
  assert.match(period, /getCurrentWeeklyPeriod/);
  assert.match(period, /Asia\/Tehran/);
});
