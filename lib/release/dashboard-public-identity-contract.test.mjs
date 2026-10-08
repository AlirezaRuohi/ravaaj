import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("shared dashboard has a single toast host outside the route-specific dashboard", () => {
  const layout = read("app/(dashboard)/me/layout.tsx");
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  assert.match(layout, /<DashboardToastHost\s*\/>/);
  assert.doesNotMatch(dashboard, /<DashboardToastHost\s*\/>/);
});

test("username gate is interactive and the locked editor is inert rather than merely blurred", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /inert=\{gated \|\| saving\}/);
  assert.match(editor, /ادامه به‌صورت پیش‌نویس خصوصی/);
  assert.match(editor, /profileTab/);
  assert.match(editor, /sessionStorage/);
  assert.match(editor, /ثبت نام کاربری/);
});

test("new portfolio contract has an additive backfill, public rendering and an explicit empty array rule", () => {
  const schema = read("prisma/schema.prisma");
  const sql = read("prisma/migrations/20261008021500_person_public_portfolio_links/migration.sql");
  const route = read("app/api/me/public-profile/route.ts");
  const page = read("app/people/[username]/page.tsx");
  assert.match(schema, /portfolioLinks\s+Json\?/);
  assert.match(sql, /ALTER TABLE "user_public_profiles" ADD COLUMN IF NOT EXISTS "portfolioLinks" JSONB/);
  assert.match(sql, /jsonb_build_array/);
  assert.match(route, /hasNewPortfolioContract/);
  assert.match(route, /parseStrictPublicPortfolioLinks/);
  assert.match(route, /portfolioLinks\[0\]\?\.url \?\? null/);
  assert.match(page, /person\.profile\.portfolioLinks\.map/);
});

test("support removal checks the resulting server state before mutating local cards", () => {
  const source = read("app/(dashboard)/me/_components/SupportsDashboardPanel.tsx");
  assert.match(source, /desiredState: false/);
  assert.match(source, /result\.active !== false/);
  assert.match(source, /await onDelete\?\.\(target\)/);
  assert.doesNotMatch(source, /\.catch\(\(\) => \{\}\)/);
});

test("owner-bound session drafts never restore across accounts", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  const api = read("app/api/me/public-profile/route.ts");
  assert.match(api, /userId: user\.id/);
  assert.match(editor, /"rawag-public-identity-draft:" \+ data\.userId/);
  assert.match(editor, /ownerIdRef\.current === data\.userId/);
  assert.match(editor, /preserveCurrent && sameOwner/);
  assert.match(editor, /24 \* 60 \* 60 \* 1000/);
});

test("PostgreSQL fixture covers migration and public visibility without mutating production", () => {
  const fixture = read("tests/integration/public-profile-portfolio-migration.test.ts");
  assert.match(fixture, /CREATE TEMP TABLE "user_public_profiles"/);
  assert.match(fixture, /ON COMMIT DROP/);
  assert.match(fixture, /for \(const statement of steps\)/);
  assert.match(fixture, /PublicProfileVisibility\.unlisted/);
  assert.match(fixture, /PublicProfileVisibility\.private/);
});

test("retry uses the current workspace key rather than a session draft storage key", () => {
  const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
  assert.match(editor, /const workspaceKey = new URLSearchParams\(window\.location\.search\)\.get\("workspace"\) \|\| "default"/);
  assert.match(editor, /void load\(workspaceKey\)\.catch/);
  assert.doesNotMatch(editor, /void load\(storageKey\)\.catch/);
});

test("dashboard toast preserves remaining visible time on hover and focus", () => {
  const source = read("components/dashboard/DashboardToast.tsx");
  assert.match(source, /timer\.remaining = Math\.max\(0, timer\.remaining - \(Date\.now\(\) - timer\.startedAt\)\)/);
  assert.match(source, /timer\.startedAt = Date\.now\(\)/);
});
