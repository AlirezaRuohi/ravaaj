import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("needs has a real dedicated edit route instead of redirecting back to detail", async () => {
  const source = await read("app/admin/needs/[id]/edit/page.tsx");

  assert.match(source, /ContentAdminClient/);
  assert.match(source, /entity="needs"/);
  assert.match(source, /mode="edit"/);
  assert.doesNotMatch(source, /redirect\(/);
});

test("needs and ideas use review-first detail and task-based workspace editing", async () => {
  const source = await read("app/admin/_components/ContentAdminClient.tsx");

  assert.match(source, /type NeedIdeaEditorWorkspace = "core" \| "evidence" \| "media" \| "relations" \| "governance" \| "advanced"/);
  assert.match(source, /function NeedIdeaEditor\(/);
  assert.match(source, /function NeedIdeaReviewDetail\(/);
  assert.match(source, /هویت و مسئله/);
  assert.match(source, /راه‌حل و اعتبارسنجی/);
  assert.match(source, /مسئله و مخاطب/);
  assert.match(source, /شواهد و راه‌حل‌های فعلی/);
  assert.match(source, /آمادگی برای Review/);
  assert.match(source, /موارد نیازمند توجه/);

  const detailStart = source.indexOf("if (isDetailMode)");
  const editStart = source.indexOf("\n\n  return (", detailStart + 1);
  const detailBranch = source.slice(detailStart, editStart);
  assert.ok(detailStart >= 0 && editStart > detailStart);
  assert.match(detailBranch, /<NeedIdeaReviewDetail/);
  assert.doesNotMatch(detailBranch, /<NeedIdeaEditor/);
});

test("needs and ideas keep editing separate from moderation and protect unsaved work", async () => {
  const source = await read("app/admin/_components/ContentAdminClient.tsx");

  assert.match(source, /delete payload\.status/);
  assert.match(source, /تغییر از صفحه بررسی/);
  assert.match(source, /تصمیم انتشار باید جدا و آگاهانه از صفحه Review ثبت شود/);
  assert.match(source, /window\.addEventListener\("beforeunload"/);
  assert.match(source, /تغییرات این نوبت/);
  assert.match(source, /سیگنال‌های سیستمی/);
  assert.match(source, /از فرم ادمین قابل بازنویسی نیستند/);
  assert.match(source, /for \(const key of \["wantsCount", "testersCount", "willingToPayCount", "followerCount", "commentCount", "collectedAmount"\]\) delete payload\[key\]/);
});

test("moderation sends a minimal status patch and correction requests carry a reason", async () => {
  const source = await read("app/admin/_components/ContentAdminClient.tsx");
  const quickStart = source.indexOf("async function quickStatus");
  const deleteStart = source.indexOf("function requestDeleteItem", quickStart);
  const quickStatus = source.slice(quickStart, deleteStart);

  assert.ok(quickStart >= 0 && deleteStart > quickStart);
  assert.match(quickStatus, /body: JSON\.stringify\(\{\s*status: nextStatus,\s*reason:/s);
  assert.doesNotMatch(quickStatus, /\.\.\.item/);
  assert.match(source, /درخواست اصلاح/);
  assert.match(source, /onStatus\(item, "needs_edit", `درخواست اصلاح: \$\{reason\}`\)/);
});

test("detail and edit loading avoid list over-fetch and cancel stale requests", async () => {
  const source = await read("app/admin/_components/ContentAdminClient.tsx");
  const loadStart = source.indexOf("async function load(signal?: AbortSignal)");
  const loadEnd = source.indexOf("\n\n  const loadKeyRef", loadStart);
  const loadBlock = source.slice(loadStart, loadEnd);

  assert.ok(loadStart >= 0 && loadEnd > loadStart);
  assert.match(loadBlock, /if \(isListMode\)/);
  assert.match(loadBlock, /if \(viewMode === "edit"\)/);
  assert.match(loadBlock, /fetch\("\/api\/admin\/content-users"/);
  assert.match(loadBlock, /signal/);
  assert.doesNotMatch(loadBlock, /pageSize", "100"/);
  assert.match(source, /new AbortController\(\)/);
  assert.match(source, /controller\.abort\(\)/);
  assert.match(source, /expectedKind = entity === "ideas" \? "idea" : entity === "needs" \? "need" : null/);
});

test("idea-specific stage, current solution and solution status survive admin persistence", async () => {
  const source = await read("lib/admin/content-management.ts");

  assert.match(source, /solutionStatus: str\(payload\.solutionStatus \?\? meta\.solutionStatus\) \|\| null/);
  assert.match(source, /stage: str\(payload\.stage \?\? meta\.stage\) \|\| null/);
  assert.match(source, /currentSolution: str\(payload\.currentSolution \?\? payload\.problemContext \?\? meta\.currentSolution\) \|\| null/);
  assert.match(source, /currentSolution: nullable\(payload\.currentSolution \?\? payload\.problemContext\)/);
  assert.match(source, /stage: nullable\(payload\.stage\)/);
  assert.match(source, /stage: payload\.stage !== undefined \? nullable\(payload\.stage\) : current\.stage/);
  assert.match(source, /currentSolution: payload\.currentSolution !== undefined \|\| payload\.problemContext !== undefined \? nullable\(payload\.currentSolution \?\? payload\.problemContext\) : current\.currentSolution/);
  assert.match(source, /solutionStatus: str\(meta\.solutionStatus\)/);
});

test("needs and ideas system counters remain database-derived during admin updates", async () => {
  const source = await read("lib/admin/content-management.ts");
  const updateStart = source.indexOf("export async function updateAdminNeed");
  const deleteStart = source.indexOf("export async function deleteAdminNeed", updateStart);
  const updateBlock = source.slice(updateStart, deleteStart);

  assert.match(updateBlock, /wantsCount: current\.wantsCount/);
  assert.match(updateBlock, /testersCount: current\.testersCount/);
  assert.match(updateBlock, /willingToPayCount: current\.willingToPayCount/);
  assert.match(updateBlock, /followerCount: current\.followerCount/);
  assert.match(updateBlock, /commentCount: current\.commentCount/);
  assert.match(updateBlock, /collectedAmount: current\.collectedAmount/);
});

test("needs and ideas connections use the in-admin confirmation dialog rather than browser confirm", async () => {
  const source = await read("app/admin/_components/ContentAdminClient.tsx");
  const start = source.indexOf("function AdminNeedConnections");
  const end = source.indexOf("\nfunction ", start + 20);
  const block = source.slice(start, end > start ? end : undefined);

  assert.ok(start >= 0);
  assert.match(block, /AdminConfirmDialog/);
  assert.match(block, /disconnectCandidate/);
  assert.doesNotMatch(block, /window\.confirm/);
});
