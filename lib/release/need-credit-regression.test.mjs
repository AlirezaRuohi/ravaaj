import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const needsData = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const needsApi = readFileSync(new URL("../../app/api/needs/route.ts", import.meta.url), "utf8") + readFileSync(new URL("../data/need-list.ts", import.meta.url), "utf8");
const needDetailApi = readFileSync(new URL("../../app/api/needs/[slug]/route.ts", import.meta.url), "utf8");
const meNeedsApi = readFileSync(new URL("../../app/api/me/needs/route.ts", import.meta.url), "utf8");
const dashboardClient = readFileSync(new URL("../../app/(dashboard)/me/MeDashboardClient.tsx", import.meta.url), "utf8");
const needsPage = [
  readFileSync(new URL("../../app/needs/page.tsx", import.meta.url), "utf8"),
  readFileSync(new URL("../../app/needs/NeedsListClient.tsx", import.meta.url), "utf8"),
].join("\n");
const homepageNeeds = readFileSync(new URL("../../components/Sections/KashYekiMisakhtSection.tsx", import.meta.url), "utf8");
const userDetail = readFileSync(new URL("../../app/admin/_components/UserDetailClient.tsx", import.meta.url), "utf8");
const adminRbac = readFileSync(new URL("../auth/admin-rbac.ts", import.meta.url), "utf8");
const legacyNeedMigration = readFileSync(new URL("../../prisma/migrations/20260714235500_restore_legacy_needs_and_fix_visibility/migration.sql", import.meta.url), "utf8");
const adminRoute = readFileSync(new URL("../../app/api/admin/[[...route]]/route.ts", import.meta.url), "utf8");
const adminOperations = readFileSync(new URL("../admin/operations.ts", import.meta.url), "utf8");
const currentUserHook = readFileSync(new URL("../hooks/useCurrentUser.ts", import.meta.url), "utf8");
const accountPanel = readFileSync(new URL("../../app/(dashboard)/me/_components/AccountDashboardPanel.tsx", import.meta.url), "utf8");
const walletPanel = readFileSync(new URL("../../app/(dashboard)/me/_components/WalletDashboardPanel.tsx", import.meta.url), "utf8");
const walletTransactionsPanel = readFileSync(new URL("../../app/(dashboard)/me/_components/WalletTransactionsReceiptPanel.tsx", import.meta.url), "utf8");
const walletService = readFileSync(new URL("../wallet/ledger-service.ts", import.meta.url), "utf8");
const adminStore = readFileSync(new URL("../admin/store.ts", import.meta.url), "utf8");
const needRanking = readFileSync(new URL("../data/ranking.ts", import.meta.url), "utf8");

test("need list separates ideas and exposes unpublished needs only to their owner", () => {
  assert.match(needsData, /contentKind:\s*"need"/);
  assert.match(needsData, /(?:authorUserId:\s*viewerUserId|"authorUserId"\s*=\s*\$\{options\.viewerUserId\})/);
  assert.match(needsData, /includeOwnerNonPublic/);
  assert.match(needsApi, /includeMine/);
  assert.match(needsApi, /visibility:\s*\["approved",\s*"published"\]/);
  assert.match(meNeedsApi, /dbListNeedsForWorkspace/);
  assert.match(meNeedsApi, /getActiveWorkspaceForUser/);
  assert.match(needsData, /ownerOnly/);
  assert.match(meNeedsApi, /interaction enrichment failed; returning stored counters/);
  assert.match(dashboardClient, /fetchDashboardJson<[\s\S]*?>\(\s*"\/api\/me\/needs"/);
  assert.match(dashboardClient, /تلاش دوباره/);
  assert.match(needsPage, /getNeedListData\(\{ includeMine: true \}\)/);
  assert.match(needsPage, /includeMine: "1"/);
  assert.match(needsPage, /فقط برای شما/);
  assert.match(homepageNeeds, /\/api\/needs\?includeMine=1/);
  assert.match(homepageNeeds, /visibility === "owner_only"/);
  assert.match(homepageNeeds, /need\.ownerOnly \? \(/);
  assert.match(homepageNeeds, /در انتظار انتشار/);
  assert.match(needRanking, /contentKind:\s*"need"/);
  assert.match(legacyNeedMigration, /FROM "admin_records" ar/);
  assert.match(legacyNeedMigration, /ar\."entity" IN \('needs', 'ideas'\)/);
});

test("need owner can preview a pending need without making it public", () => {
  assert.match(needsData, /const isOwner = Boolean\(options\?\.viewerUserId/);
  assert.match(needsData, /if \(!isPublic && !isOwner\) return null/);
  assert.match(needsData, /ownerPreview:\s*!isPublic && isOwner/);
  assert.match(needDetailApi, /viewerUserId:\s*userId/);
});

test("admin bonus adjustment is permission-checked and appended to the wallet ledger", () => {
  assert.match(adminRoute, /adjustCredit:[\s\S]*requiresSecondApproval:\s*false/);
  assert.match(adminRoute, /hasEveryPermission\(session, policy\.requiredPermissions\)/);
  assert.match(adminRoute, /این درخواست قدیمی دیگر از صف تأیید دوم اجرا نمی‌شود/);
  assert.match(adminOperations, /adjustWalletBonus\(tx/);
  assert.match(walletService, /pg_advisory_xact_lock/);
  assert.match(walletService, /type:\s*"admin_adjustment"/);
  assert.match(walletService, /walletTransaction\.create/);
  assert.match(adminOperations, /data:\s*\{ userId, credit: after, bonusBalance: after/);
  assert.match(adminRbac, /adjustCredit:\s*\["users\.edit"\]/);
  assert.match(userDetail, /<ActionHub\s+slug="users"\s+entity="users"\s+record=\{record\}\s+onDone=\{load\}(?:\s+compact)?\s*\/>/);
});

test("wallet balance moved out of account settings into a dedicated dashboard", () => {
  assert.match(currentUserHook, /cache:\s*"no-store"/);
  assert.match(currentUserHook, /window\.addEventListener\("focus", refreshWhenActive\)/);
  assert.match(currentUserHook, /CURRENT_USER_TIMEOUT_MS = 10_000/);
  assert.doesNotMatch(accountPanel, /اعتبار قابل استفاده/);
  assert.match(walletPanel, /کیف پول رواج/);
  assert.match(walletPanel, /شارژ کیف پول/);
  assert.match(walletPanel, /موجودی قابل استفاده/);
  assert.doesNotMatch(walletPanel, /تراکنش‌های کیف پول|گردش کیف پول/);
  assert.match(walletTransactionsPanel, /گردش کیف پول/);
  assert.match(adminStore, /walletAccount:\s*true/);
  assert.match(adminStore, /walletCashBalance/);
  assert.match(adminStore, /walletBonusBalance/);
  assert.match(adminStore, /const sanitizedProfile = \{ \.\.\.\(profile \?\? \{\}\) \}/);
  assert.match(adminStore, /\{ \.\.\.sanitizedProfile, \.\.\.core, id: user\.id \}/);
});


test("need publication is not trapped behind second-admin approval", () => {
  const sensitiveNeedBlock = adminRoute.match(/const SENSITIVE_NEED_UPDATE_FIELDS = new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? "";
  assert.doesNotMatch(sensitiveNeedBlock, /"status"/);
  assert.match(adminRoute, /const result = await updateAdminNeed\(id, body/);
});
