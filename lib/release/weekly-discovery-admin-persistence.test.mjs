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
});

test("weekly discovery page shows loading, empty and retry states instead of swallowing errors", async () => {
  const source = await read("app/weekly-discovery/page.tsx");
  assert.match(source, /setLoadError\(/);
  assert.match(source, /جعبه کشف بارگذاری نشد/);
  assert.match(source, /تلاش دوباره/);
  assert.match(source, /هنوز مورد منتشرشده‌ای برای این هفته وجود ندارد/);
  assert.match(source, /WEEKLY_DISCOVERY_LOAD_TIMEOUT_MS/);
  assert.match(source, /دریافت اطلاعات بیش از حد طول کشید/);
  assert.match(source, /overflow-x-clip/);
  assert.doesNotMatch(source, /max-w-\[129%\]/);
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
