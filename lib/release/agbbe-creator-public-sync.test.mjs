import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const maker = read("lib/public-profiles/makers.ts");
const creatorPage = read("components/creator/CreatorPageClient.tsx");
const oldMakerPage = read("app/makers/[slug]/MakerProfileClient.tsx");
const products = read("app/products/ProductListClient.tsx");

test("public creator personal fields are sourced from published display identity and private drafts never leak", () => {
  assert.match(maker, /createdBy: \{/);
  assert.match(maker, /publicProfile: \{/);
  assert.match(maker, /visibility: true/);
  assert.match(maker, /rawOwnerProfile\.visibility/);
  assert.match(maker, /VISIBLE_PROFILE_STATES/);
  assert.match(maker, /ownerPublicProfile \? normalizePublicSocialLinks/);
  assert.match(maker, /ownerPublicProfile \? normalizePublicHttpUrl\(ownerPublicProfile\.websiteUrl\) : null/);
  assert.match(maker, /ownerPublicProfile\?\.headline/);
  assert.match(maker, /ownerPublicProfile\?\.publicCity/);
  assert.match(maker, /ownerPublicProfile\?\.bio \?\? workspace\.bio/);
});

test("creator profile UI uses identity-safe avatar and omits redundant personal type label", () => {
  assert.match(creatorPage, /import \{ UserAvatar \}/);
  assert.match(creatorPage, /<UserAvatar avatar=\{maker\.avatarUrl\}/);
  assert.match(creatorPage, /maker\.type === "organization" \? kindLine : null/);
  assert.doesNotMatch(creatorPage, /onOpenDiscussions/);
  assert.match(oldMakerPage, /import \{ UserAvatar \}/);
  assert.match(oldMakerPage, /maker\.bio \? <p/);
});

test("product listing places its status on the cover rather than forcing a narrow title row", () => {
  assert.match(products, /pointer-events-none absolute left-2\.5 top-2\.5 z-10/);
  assert.doesNotMatch(products, /shrink-0 rounded-xl px-2 py-1 text-\[10px\] font-extrabold ring-1/);
});

test("local Docker fixtures use a safe example environment when present in the checkout", () => {
  const envPath = path.join(root, ".env.rawag.docker.example");
  const composePath = path.join(root, "compose.rawag.local.yml");
  const hasEnv = fs.existsSync(envPath);
  const hasCompose = fs.existsSync(composePath);

  // These local-only fixtures are intentionally excluded by .dockerignore from production
  // build contexts. Verify their contents in a full repository checkout, but do not fail
  // the production image build because Docker correctly omitted them.
  if (!hasEnv && !hasCompose) return;

  assert.equal(hasEnv, true, "local Docker environment example is missing");
  assert.equal(hasCompose, true, "local Docker Compose example is missing");
  const env = read(".env.rawag.docker.example");
  const compose = read("compose.rawag.local.yml");
  assert.match(env, /RAWAG_LOCAL_DB_PASSWORD=/);
  assert.match(env, /RAWAG_LOCAL_REDIS_PASSWORD=/);
  assert.match(compose, /@postgres:5432\/rawag/);
  assert.match(compose, /localhost|127\.0\.0\.1/);
  assert.doesNotMatch(compose, /rawag\.ir|supabase\.co/);
});
