import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public communication state uses normalized Prisma models", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /model NewsletterSubscriber\s*\{/);
  assert.match(schema, /model CommunicationDelivery\s*\{/);
  assert.match(schema, /model LaunchReminder\s*\{/);
  assert.match(schema, /model ContactMessage\s*\{/);

  const newsletterRoute = read("app/api/newsletter/route.ts");
  assert.match(newsletterRoute, /prisma\.newsletterSubscriber/);
  assert.doesNotMatch(newsletterRoute, /prisma\.adminRecord/);

  const launchRoute = read("app/api/launch-reminders/route.ts");
  assert.match(launchRoute, /prisma\.launchReminder/);
  assert.doesNotMatch(launchRoute, /prisma\.adminRecord/);

  const contactRoute = read("app/api/contact/route.ts");
  assert.match(contactRoute, /prisma\.contactMessage/);
  assert.doesNotMatch(contactRoute, /prisma\.adminRecord/);
});

test("delivery workers no longer store recipient state in AdminRecord", () => {
  const newsletterDelivery = read("lib/data/newsletter-delivery.ts");
  assert.match(newsletterDelivery, /prisma\.newsletterSubscriber\.findMany/);
  assert.match(newsletterDelivery, /prisma\.communicationDelivery\.upsert/);
  assert.doesNotMatch(newsletterDelivery, /entity:\s*["']newsletter["']/);
  assert.doesNotMatch(newsletterDelivery, /entity:\s*["']communicationDeliveries["']/);

  const launchDelivery = read("lib/data/launch-reminder-delivery.ts");
  assert.match(launchDelivery, /FROM launch_reminders/);
  assert.match(launchDelivery, /prisma\.launchReminder\.updateMany/);
  assert.doesNotMatch(launchDelivery, /prisma\.adminRecord/);
});

test("migration backfills legacy communication rows without deleting audit evidence", () => {
  const migration = read("prisma/migrations/20260714213000_normalize_public_communications/migration.sql");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "newsletter_subscribers"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "launch_reminders"/);
  assert.match(migration, /WHERE ar\.entity = 'newsletter'/);
  assert.match(migration, /WHERE ar\.entity = 'launchReminders'/);
  assert.doesNotMatch(migration, /DELETE\s+FROM\s+"?admin_records"?/i);
});
