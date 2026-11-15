import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schemaSource = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
const formSource = readFileSync(new URL("../../components/needs/NeedSubmitForm.tsx", import.meta.url), "utf8");
const ideaFormSource = readFileSync(new URL("../../components/creator/IdeaSubmitForm.tsx", import.meta.url), "utf8");
const dataSource = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const liveDetailSource = readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8");
const detailClientSource = readFileSync(new URL("../../app/needs/[slug]/NeedDetailsClient.tsx", import.meta.url), "utf8");
const dashboardSource = readFileSync(new URL("../../app/(dashboard)/me/MeDashboardClient.tsx", import.meta.url), "utf8");
const adminSubmitSource = readFileSync(new URL("../../app/admin/_components/AdminNeedSubmitForm.tsx", import.meta.url), "utf8");
const adminDataSource = readFileSync(new URL("../admin/content-management.ts", import.meta.url), "utf8");
const needValidationSource = readFileSync(new URL("../needs/submission-validation.ts", import.meta.url), "utf8");
const publicSearchSource = readFileSync(new URL("../data/public-search.ts", import.meta.url), "utf8");

test("needs keep problem and solution storage backward compatible", () => {
  assert.match(schemaSource, /problem\s+String\?/);
  assert.match(schemaSource, /solution\s+String\?/);
  assert.match(formSource, /problem:\s*problem\.trim\(\)/);
  assert.match(formSource, /solution:\s*solution\.trim\(\)/);
  assert.match(dataSource, /problem,\s*\n\s*solution:\s*solution \|\| null/);
  assert.match(dataSource, /problem:\s*n\.problem/);
  assert.match(dataSource, /solution:\s*n\.solution/);
});

test("need form separates problem context workarounds and desired outcome", () => {
  assert.match(formSource, />زمینه و تجربه مسئله</);
  assert.match(formSource, /راه‌حل‌های فعلی و انتظار از راه‌حل/);
  assert.match(formSource, />انتظار از یک راه‌حل خوب</);
  assert.match(formSource, /لازم نیست خود راه‌حل را طراحی کنی/);
  assert.doesNotMatch(formSource, />راه‌حل پیشنهادی</);
  assert.doesNotMatch(formSource, />شرح کامل نیاز</);
});

test("idea form keeps proposed solution semantics", () => {
  assert.match(ideaFormSource, /<FieldLabel required>راه‌حل پیشنهادی<\/FieldLabel>/);
  assert.match(ideaFormSource, /form\.solution\.length >= 20/);
});

test("need detail presents problem and desired outcome as distinct content", () => {
  for (const source of [liveDetailSource, detailClientSource]) {
    assert.match(source, /title="مسئله و انتظار از راه‌حل"/);
    assert.match(source, />مسئله<\/h3>/);
    assert.match(source, /\{need\.problem\}/);
    assert.match(source, />انتظار از یک راه‌حل خوب<\/h3>/);
    assert.match(source, /\{need\.solution\}/);
    assert.match(source, /title="زمینه و تجربه مسئله"/);
    assert.doesNotMatch(source, /title="صورت مسئله و مسیر پیشنهادی"/);
  }
});

test("dashboard and admin use need-specific semantics and require the problem", () => {
  assert.match(dashboardSource, /label="زمینه و تجربه مسئله"/);
  assert.match(dashboardSource, /title="مسئله و انتظار از راه‌حل"/);
  assert.match(dashboardSource, /label="انتظار از یک راه‌حل خوب"/);

  assert.match(adminSubmitSource, /<FieldLabel required>صورت مسئله کوتاه و دقیق<\/FieldLabel>/);
  assert.match(adminSubmitSource, /<FieldLabel required>زمینه و تجربه مسئله<\/FieldLabel>/);
  assert.match(adminSubmitSource, /<FieldLabel>انتظار از یک راه‌حل خوب<\/FieldLabel>/);
  assert.match(adminSubmitSource, /if \(!form\.problem\.trim\(\)\)/);
  assert.match(adminDataSource, /if \(!str\(payload\.problem\)\)/);
  assert.match(adminDataSource, /contentKind === "idea" && !str\(payload\.solution\)/);
});

test("server validation keeps need outcome optional and idea solution required", () => {
  assert.match(needValidationSource, /contentKind === "idea" && \(typeof input\.solution !== "string" \|\| input\.solution\.trim\(\)\.length < 20\)/);
  assert.match(needValidationSource, /راه‌حل پیشنهادی ایده باید حداقل ۲۰ نویسه داشته باشد/);
  assert.match(dataSource, /isIdea && !solution/);
  assert.match(dataSource, /n\.contentKind === "idea" && !nextSolution/);
  assert.match(dataSource, /راه‌حل پیشنهادی ایده الزامی است/);
});

test("interest-only search classification does not depend on desired outcome text", () => {
  assert.match(publicSearchSource, /isInterestOnly:\s*\(!stage \|\| stage === "raw"\) && !hasDemo && !n\.readinessScore/);
  assert.match(publicSearchSource, /normalizeIdeaStage\(n\.stage \?\? meta\.stage \?\? meta\.ideaMaturity\)/);
  assert.doesNotMatch(publicSearchSource, /isInterestOnly:[^\n]*n\.solution/);
});
