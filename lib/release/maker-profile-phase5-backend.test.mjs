import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const makerData = read("lib/public-profiles/makers.ts");
const makerTypes = read("lib/public-profiles/types.ts");
const makerPage = read("app/makers/[slug]/page.tsx");
const makerApi = read("app/api/makers/[slug]/route.ts");
const followApi = read("app/api/makers/[slug]/follow/route.ts");
const followButton = read("components/workspaces/MakerFollowButton.tsx");

test("maker page is backed by one central public data service instead of direct Prisma reads", () => {
  assert.match(makerData, /export async function getPublicMakerProfile/);
  assert.match(makerPage, /getPublicMakerProfile/);
  assert.match(makerPage, /getMakerPageData = cache/);
  assert.doesNotMatch(makerPage, /from "@\/lib\/db\/prisma"/);
  assert.doesNotMatch(makerPage, /prisma\./);
});

test("metadata and page render share one memoized Prisma-backed profile read", () => {
  assert.match(makerPage, /import \{ cache, type ReactNode \} from "react"/);
  const calls = makerPage.match(/await getMakerPageData\(/g) ?? [];
  assert.equal(calls.length, 2);
  assert.match(makerPage, /const getMakerPageData = cache\(\(slug: string\) => getPublicMakerProfile\(slug\)\)/);
});

test("phase5 contract exposes the complete maker backend shape", () => {
  for (const field of ["maker", "products", "campaigns", "needs", "team", "followers", "recentActivity", "specialties", "socialLinks", "viewerState"]) {
    assert.match(makerTypes, new RegExp(`\\b${field}\\b`));
  }
  assert.match(makerData, /return \{\s*maker:/);
  assert.match(makerData, /followers: workspace\._count\.followers/);
  assert.match(makerData, /viewerState: \{/);
});

test("public maker collections fail closed to public review, lifecycle and need privacy states", () => {
  assert.match(makerData, /PUBLIC_REVIEW_STATUSES/);
  assert.match(makerData, /PUBLIC_CAMPAIGN_LIFECYCLES/);
  assert.match(makerData, /lifecycleStatus: \{ in: \[\.\.\.PUBLIC_CAMPAIGN_LIFECYCLES\] \}/);
  assert.match(makerData, /\("metadata"->>'allowPublic'\) IS DISTINCT FROM 'false'/);
  assert.match(makerData, /hasPublicNeed\(workspace\.id\)/);
  assert.match(makerData, /if \(!baseEligible && publicNeedCount === 0\) return null/);
  assert.doesNotMatch(makerData, /needVisibilityRows/);
});

test("public needs are filtered and counted in PostgreSQL instead of materializing an unbounded private set", () => {
  assert.match(makerData, /COUNT\(\*\) OVER\(\) AS "publicCount"/);
  assert.match(makerData, /LIMIT \$\{limit\}/);
  assert.match(makerData, /loadPublicNeeds\(workspace\.id, contentQueryLimit\)/);
  assert.doesNotMatch(makerData, /prisma\.need\.findMany/);
  assert.match(makerData, /Number\(publicNeedRows\[0\]\?\.publicCount \?\? 0\)/);
});

test("extended maker profile fields remain opt-in and normalized", () => {
  assert.match(makerData, /PublicProfileVisibility\.public/);
  assert.match(makerData, /PublicProfileVisibility\.unlisted/);
  assert.match(makerData, /extendedProfileIsVisible/);
  assert.match(makerData, /normalizePublicSpecialties/);
  assert.match(makerData, /normalizePublicSocialLinks/);
  assert.match(makerData, /normalizePublicHttpUrl\(workspace\.websiteUrl\)/);
  assert.match(makerData, /extendedProfileVisible \? profile\?\.headline \?\? null : null/);
  assert.match(makerData, /extendedProfileVisible \? profile\?\.publicLocation \?\? null : null/);
  assert.match(makerData, /ownerPublicProfile\?\.headline \?\? null/);
  assert.match(makerData, /ownerPublicProfile\?\.bio \?\? workspace\.bio/);
  assert.match(makerData, /ownerPublicProfile\?\.publicCity \?\? null/);
  assert.match(makerData, /rawOwnerProfile\.visibility/);
});

test("team output keeps phase4 consent and destination rules inside the central data layer", () => {
  assert.match(makerData, /status: WorkspaceTeamMemberStatus\.active/);
  assert.match(makerData, /consentAt: \{ not: null \}/);
  assert.match(makerData, /consentVisible: true/);
  assert.match(makerData, /managerVisible: true/);
  assert.match(makerData, /resolvePublicTeamDestination/);
  assert.match(makerData, /registeredProfilePublic: member\.user\?\.publicProfile\?\.visibility === PublicProfileVisibility\.public/);
});

test("recent activity is publication-derived, independently bounded and excludes analytics/internal actions", () => {
  for (const event of ["product_published", "need_published", "campaign_started", "campaign_update_published"]) {
    assert.match(makerData, new RegExp(event));
  }
  assert.match(makerData, /contentQueryLimit = Math\.max\(collectionLimit, activityLimit\)/);
  assert.match(makerData, /campaignUpdate\.findMany/);
  assert.match(makerData, /publishedAt: \{ lte: now \}/);
  assert.doesNotMatch(makerData, /analyticsEvent\.find/);
  assert.doesNotMatch(makerData, /lastLogin|riskLevel|payout|iban|nationalId/);
});

test("viewer state exposes booleans without leaking private workspace roles", () => {
  assert.match(makerData, /workspaceMember\.findUnique/);
  assert.match(makerData, /workspaceFollower\.findUnique/);
  assert.match(makerData, /canFollow:/);
  assert.match(makerData, /canManage:/);
  const viewerType = makerTypes.match(/viewerState:\s*\{[\s\S]*?\n  \};/)?.[0] ?? "";
  assert.doesNotMatch(viewerType, /role|phone|email/);
});

test("maker JSON API uses the central service and is viewer-private", () => {
  assert.match(makerApi, /getSessionUserId/);
  assert.match(makerApi, /getPublicMakerProfile\(slug, \{ viewerUserId \}\)/);
  assert.match(makerApi, /Cache-Control": "private, no-store"/);
  assert.doesNotMatch(makerApi, /prisma\./);
});

test("follow mutation is CSRF-protected, desired-state idempotent and telemetry cannot roll it back", () => {
  assert.match(followApi, /isSameOriginMutation\(request\)/);
  assert.match(followApi, /readBoundedJsonObject\(request, MAX_BODY_BYTES\)/);
  assert.match(followApi, /typeof desiredActive !== "boolean"/);
  assert.match(followApi, /workspaceFollower\.createMany/);
  assert.match(followApi, /skipDuplicates: true/);
  assert.match(followApi, /workspaceFollower\.deleteMany/);
  assert.match(followApi, /telemetry must never roll back/);
  assert.match(followApi, /analyticsEvent\.create/);
  assert.match(followApi, /\.catch\(\(error\) =>/);
  assert.match(followButton, /body: JSON\.stringify\(\{/);
  assert.match(followButton, /active: nextActive/);
  assert.match(followButton, /preferences: nextPreferences/);
});

test("follow endpoints share the same maker eligibility lookup and canonical slug", () => {
  assert.match(makerData, /export async function getPublicMakerIdentity/);
  const matches = followApi.match(/getPublicMakerIdentity\(slug\)/g) ?? [];
  assert.equal(matches.length, 2);
  assert.match(followApi, /entitySlug: workspace\.slug/);
  assert.doesNotMatch(followApi, /decodeSlug/);
});

test("public maker payloads stay bounded", () => {
  assert.match(makerData, /MAX_COLLECTION_LIMIT = 60/);
  assert.match(makerData, /MAX_ACTIVITY_LIMIT = 30/);
  assert.match(makerData, /take: contentQueryLimit/);
  assert.match(makerData, /take: activityLimit/);
  assert.match(makerData, /take: 100/);
  assert.match(makerData, /LIMIT \$\{limit\}/);
});
