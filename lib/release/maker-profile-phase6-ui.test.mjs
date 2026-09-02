import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const page = read("app/makers/[slug]/page.tsx");
const client = read("app/makers/[slug]/MakerProfileClient.tsx");
const followButton = read("components/workspaces/MakerFollowButton.tsx");
const docs = read("docs/maker-profile-phase6-ui.md");

test("maker server page keeps one backend read and delegates the interactive UI", () => {
  assert.match(page, /getMakerPageData\(\(await params\)\.slug\)/);
  assert.match(page, /<MakerProfileClient profile=\{profile\}/);
  assert.match(page, /linkedTeamMemberCount/);
  assert.doesNotMatch(client, /from "@\/lib\/db\/prisma"/);
  assert.doesNotMatch(client, /fetch\(`\/api\/makers/);
});

test("phase 6 follows the shared public-detail hierarchy", () => {
  assert.match(client, /<EntityBreadcrumb/);
  assert.match(client, /<MakerHero/);
  assert.match(client, /<StatsStrip/);
  assert.match(client, /id="maker-profile-content"/);
  assert.match(client, /role="tablist"/);
  assert.match(client, /role="tab"/);
  assert.match(client, /role="tabpanel"/);
  assert.match(client, /aria-selected=\{active\}/);
  assert.match(client, /aria-controls=\{`maker-panel-\$\{tab\.id\}`\}/);
  assert.match(client, /event\.key === "ArrowLeft"/);
  assert.match(client, /event\.key === "ArrowRight"/);
  assert.match(client, /event\.key === "Home"/);
  assert.match(client, /event\.key === "End"/);
});

test("all roadmap tabs are present and keep their own full collections", () => {
  for (const [id, label] of [
    ["overview", "نمای کلی"],
    ["products", "محصولات"],
    ["campaigns", "همراهی‌ها"],
    ["needs", "نیازها"],
    ["team", "تیم"],
    ["about", "معرفی"],
  ]) {
    assert.match(client, new RegExp(`id: "${id}", label: "${label}"`));
  }
  assert.match(client, /activeTab === "products"\) return <ProductsGrid items=\{profile\.products\}/);
  assert.match(client, /activeTab === "campaigns"\) return <CampaignsGrid items=\{profile\.campaigns\}/);
  assert.match(client, /activeTab === "needs"\) return <NeedsGrid items=\{profile\.needs\}/);
  assert.match(client, /activeTab === "team"\) return <TeamGrid items=\{profile\.team\}/);
});

test("overview is preview-only instead of rendering every public record at once", () => {
  assert.match(client, /const OVERVIEW_ITEM_LIMIT = 3/);
  assert.match(client, /const OVERVIEW_TEAM_LIMIT = 4/);
  assert.match(client, /const OVERVIEW_ACTIVITY_LIMIT = 6/);
  assert.match(client, /profile\.products\.slice\(0, OVERVIEW_ITEM_LIMIT\)/);
  assert.match(client, /profile\.campaigns\.slice\(0, OVERVIEW_ITEM_LIMIT\)/);
  assert.match(client, /profile\.needs\.slice\(0, OVERVIEW_ITEM_LIMIT\)/);
  assert.match(client, /profile\.team\.slice\(0, OVERVIEW_TEAM_LIMIT\)/);
  assert.match(client, /profile\.recentActivity\.slice\(0, OVERVIEW_ACTIVITY_LIMIT\)/);
});

test("maker hero consumes the complete public presentation state", () => {
  for (const field of ["coverImageUrl", "avatarUrl", "headline", "publicLocation", "verified", "industry"]) {
    assert.match(client, new RegExp(`maker\\.${field}`));
  }
  assert.match(client, /profile\.viewerState\.canManage/);
  assert.match(client, /profile\.viewerState\.canFollow/);
  assert.match(client, /initialActive=\{profile\.viewerState\.following\}/);
  assert.match(client, /initialCount=\{profile\.followers\}/);
  assert.match(followButton, /initialActive = false/);
  assert.match(followButton, /initialCount = 0/);
  assert.match(followButton, /aria-pressed=\{active\}/);
});

test("content cards preserve canonical routes and public-team destinations", () => {
  assert.match(client, /`\/products\/\$\{encodeURIComponent\(item\.slug\)\}`/);
  assert.match(client, /`\/hamrahi\/\$\{encodeURIComponent\(item\.slug\)\}`/);
  assert.match(client, /`\/needs\/\$\{encodeURIComponent\(item\.slug\)\}`/);
  assert.match(client, /member\.destination\.kind === "internal"/);
  assert.match(client, /مشاهده پروفایل در رواج/);
  assert.match(client, /مشاهده نمونه‌کار/);
  assert.match(client, /مشاهده وب‌سایت/);
});

test("phase 6 keeps public media and external navigation inside reviewed boundaries", () => {
  assert.match(client, /<RuntimeImage/);
  assert.doesNotMatch(client, /<img\b/);
  assert.match(client, /target="_blank" rel="ugc nofollow noopener noreferrer"/);
  assert.match(client, /profile\.specialties\.map/);
  assert.match(client, /profile\.socialLinks\.map/);
  assert.match(docs, /Overview is intentionally bounded/i);
  assert.match(docs, /No new database migration/i);
});
