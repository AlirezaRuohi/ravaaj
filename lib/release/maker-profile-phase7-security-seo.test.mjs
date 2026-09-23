import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const page = read("app/makers/[slug]/page.tsx");
const client = read("app/makers/[slug]/MakerProfileClient.tsx");
const peoplePage = read("app/people/[username]/page.tsx");
const makerData = read("lib/public-profiles/makers.ts");
const makerTypes = read("lib/public-profiles/types.ts");
const navigation = read("lib/public-profiles/navigation.ts");
const api = read("app/api/makers/[slug]/route.ts");
const seo = read("lib/public-profiles/maker-seo.ts");
const docs = read("docs/maker-profile-phase7-security-seo.md");

test("external team navigation revalidates every stored URL at the public read boundary", () => {
  assert.match(navigation, /normalizePublicHttpUrl/);
  assert.match(navigation, /const portfolioUrl = normalizePublicHttpUrl\(input\.portfolioUrl\)/);
  assert.match(navigation, /const websiteUrl = normalizePublicHttpUrl\(input\.websiteUrl\)/);
  assert.match(navigation, /if \(input\.memberType !== "external"\) return null/);
});

test("all public-profile external links isolate opener and referrer state", () => {
  for (const source of [client, peoplePage]) {
    const externalLinks = source.match(/<a[^>]*target="_blank"[^>]*>/g) ?? [];
    assert.ok(externalLinks.length > 0);
    for (const link of externalLinks) {
      assert.match(link, /rel="ugc nofollow noopener noreferrer"/);
      assert.match(link, /referrerPolicy="no-referrer"/);
    }
  }
});

test("maker metadata has canonical, visibility-aware robots, OpenGraph and Twitter contracts", () => {
  assert.match(page, /getMakerCanonicalPath\(maker\.slug\)/);
  assert.match(page, /maker\.profileVisibility === PublicProfileVisibility\.public/);
  assert.match(page, /robots: \{/);
  assert.match(page, /alternates: \{ canonical \}/);
  assert.match(page, /openGraph: \{/);
  assert.match(page, /twitter: \{/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
});

test("maker structured data is safely serialized and covers the roadmap schema", () => {
  assert.match(page, /buildMakerJsonLd\(profile, SITE_URL\)/);
  assert.match(page, /serializeJsonLd\(structuredData\)/);
  assert.doesNotMatch(page, /JSON\.stringify\(structuredData\)/);
  for (const schemaType of ["ProfilePage", "Organization", "Person", "BreadcrumbList"]) {
    assert.match(seo, new RegExp(`"${schemaType}"`));
  }
  assert.match(seo, /sameAs/);
  assert.match(seo, /knowsAbout/);
  assert.match(seo, /worksFor/);
  assert.match(seo, /normalizePublicHttpUrl/);
});

test("public maker API is non-cacheable, non-indexable and MIME-sniff protected", () => {
  assert.match(api, /"Cache-Control": "private, no-store"/);
  assert.match(api, /"X-Content-Type-Options": "nosniff"/);
  assert.match(api, /"X-Robots-Tag": "noindex, nofollow"/);
  assert.match(api, /headers: PUBLIC_API_HEADERS/);
});

test("the public DTO remains an explicit privacy allow-list", () => {
  assert.match(makerData, /whitelist-only public read/);
  assert.doesNotMatch(makerTypes, /\b(?:phone|email|role|riskState|riskLevel|bank|iban|nationalId|lastLogin|settlement)\b/i);
  assert.match(docs, /Public API deny-list regression guard/i);
});


test("maker raw SQL respects the Prisma-mapped needs table name", () => {
  assert.doesNotMatch(makerData, /FROM "Need"/);
  assert.match(makerData, /FROM "needs"/);
});

test("phase 7 is migration-free and records indexing boundaries", () => {
  assert.match(docs, /No database migration/i);
  assert.match(docs, /public.*index/i);
  assert.match(docs, /unlisted[\s\S]*private[\s\S]*noindex/i);
});
