import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const needsData = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const needsApi = readFileSync(new URL("../../app/api/needs/route.ts", import.meta.url), "utf8");
const needDetailApi = readFileSync(new URL("../../app/api/needs/[slug]/route.ts", import.meta.url), "utf8");
const meNeedsApi = readFileSync(new URL("../../app/api/me/needs/route.ts", import.meta.url), "utf8");
const needsPage = readFileSync(new URL("../../app/needs/page.tsx", import.meta.url), "utf8");
const adminRoute = readFileSync(new URL("../../app/api/admin/[[...route]]/route.ts", import.meta.url), "utf8");
const adminOperations = readFileSync(new URL("../admin/operations.ts", import.meta.url), "utf8");
const currentUserHook = readFileSync(new URL("../hooks/useCurrentUser.ts", import.meta.url), "utf8");
const accountPanel = readFileSync(new URL("../../app/(dashboard)/me/_components/AccountDashboardPanel.tsx", import.meta.url), "utf8");
const adminStore = readFileSync(new URL("../admin/store.ts", import.meta.url), "utf8");
const needRanking = readFileSync(new URL("../data/ranking.ts", import.meta.url), "utf8");

test("need list separates ideas and exposes unpublished needs only to their owner", () => {
  assert.match(needsData, /contentKind:\s*"need"/);
  assert.match(needsData, /authorUserId:\s*viewerUserId/);
  assert.match(needsData, /includeOwnerNonPublic/);
  assert.match(needsApi, /includeMine/);
  assert.match(needsApi, /visibility:\s*\["approved",\s*"published"\]/);
  assert.match(meNeedsApi, /contentKind:\s*"need"/);
  assert.match(needsPage, /\/api\/needs\?includeMine=1/);
  assert.match(needsPage, /فقط برای شما/);
  assert.match(needRanking, /contentKind:\s*"need"/);
});

test("need owner can preview a pending need without making it public", () => {
  assert.match(needsData, /const isOwner = Boolean\(options\?\.viewerUserId/);
  assert.match(needsData, /if \(!isPublic && !isOwner\) return null/);
  assert.match(needsData, /ownerPreview:\s*!isPublic && isOwner/);
  assert.match(needDetailApi, /viewerUserId:\s*userId/);
});

test("admin credit adjustment is immediate, permission-checked and atomic", () => {
  assert.match(adminRoute, /adjustCredit:[\s\S]*requiresSecondApproval:\s*false/);
  assert.match(adminRoute, /hasEveryPermission\(session, policy\.requiredPermissions\)/);
  assert.match(adminRoute, /این درخواست قدیمی دیگر از صف تأیید دوم اجرا نمی‌شود/);
  assert.match(adminOperations, /FOR UPDATE/);
  assert.match(adminOperations, /GREATEST\(0, current_user\."credit" \+ \$\{/);
  assert.match(adminOperations, /data:\s*\{ userId, credit: after/);
});

test("user profile reads fresh credit and visibly renders the balance", () => {
  assert.match(currentUserHook, /cache:\s*"no-store"/);
  assert.match(currentUserHook, /window\.addEventListener\("focus", refreshFromServer\)/);
  assert.match(accountPanel, /label:\s*"اعتبار قابل استفاده"/);
  assert.match(accountPanel, /user\.credit/);
  assert.match(adminStore, /walletBalance:\s*user\.credit/);
  assert.match(adminStore, /\{ \.\.\.\(profile \?\? \{\}\), \.\.\.core, id: user\.id \}/);
});
