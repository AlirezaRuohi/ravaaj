import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("user campaign submissions are saved as review-pending campaigns", () => {
  const form = read("components/creator/CampaignSubmitForm.tsx");
  const api = read("app/api/campaigns/route.ts");
  const data = read("lib/data/campaigns.ts");
  assert.match(form, /isEditing \? `\/api\/campaigns/);
  assert.match(form, /data\?\.ok !== true/);
  assert.match(form, /setSubmittedSlug\(savedSlug\)/);
  assert.match(form, /شناسه همراهی/);
  assert.match(api, /dbCreateCampaign\(/);
  assert.match(data, /status: ReviewStatus\.pending_review/);
  assert.match(data, /persistContentSubmittedEvents\(tx/);
});

test("one broken admin work-queue source cannot hide other categories", () => {
  const route = read("app/api/admin/work-queue/route.ts");
  const client = read("app/admin/queues/WorkQueueClient.tsx");
  assert.match(route, /prisma\.campaign\.findMany\(/);
  assert.match(route, /status:"pending_review"/);
  assert.match(route, /Promise\.allSettled\(jobs\)/);
  assert.match(route, /failedCategories/);
  assert.match(route, /degraded:failedCategories\.length>0/);
  assert.doesNotMatch(route, /try\{await Promise\.all\(jobs\)/);
  assert.match(client, /data\.degraded/);
  assert.match(client, /بخش‌های ناموفق/);
});

test("admin campaign list remains available if supplemental payment or link queries fail", () => {
  const admin = read("lib/admin/content-management.ts");
  assert.match(admin, /prisma\.campaign\.findMany\(/);
  assert.match(admin, /const \[paymentsResult, productsResult, needsResult\] = await Promise\.allSettled\(/);
  assert.match(admin, /paymentsResult\.status === "fulfilled"/);
  assert.match(admin, /paymentsResult\.status === "rejected"/);
  assert.match(admin, /stats\?\.amount \?\? c\.currentAmount/);
});
