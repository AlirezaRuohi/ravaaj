import assert from "node:assert/strict";
import test from "node:test";
import type { PublicMakerProfileData } from "./types";
import {
  buildMakerJsonLd,
  getMakerCanonicalPath,
  getMakerSeoDescription,
  getPublicSiteUrl,
  toAbsolutePublicUrl,
} from "./maker-seo";

const profile: PublicMakerProfileData = {
  maker: {
    id: "workspace-1",
    slug: "atelier one",
    displayName: "آتلیه یک",
    avatarUrl: "/media/avatar.webp",
    bio: "معرفی   عمومی آتلیه",
    websiteUrl: "https://atelier.example/about#team",
    headline: null,
    coverImageUrl: null,
    publicLocation: "تهران",
    profileVisibility: "public",
    type: "organization",
    organizationType: "studio",
    industry: "design",
    verified: true,
    plusBadge: false,
  },
  stats: { products: 1, campaigns: 0, needs: 0, team: 2, followers: 3 },
  products: [],
  campaigns: [],
  needs: [],
  team: [
    {
      id: "team-1",
      memberType: "registered",
      displayName: "مینا",
      avatarUrl: null,
      publicTitle: "مدیر محصول",
      publicBio: null,
      plusBadge: false,
      destination: { kind: "internal", href: "/people/mina" },
    },
    {
      id: "team-2",
      memberType: "external",
      displayName: "رضا",
      avatarUrl: null,
      publicTitle: "توسعه‌دهنده",
      publicBio: null,
      plusBadge: false,
      destination: { kind: "website", href: "javascript:alert(1)" },
    },
  ],
  followers: 3,
  recentActivity: [],
  specialties: ["طراحی صنعتی"],
  socialLinks: [
    { kind: "linkedin", url: "https://linkedin.com/company/atelier-one" },
    { kind: "other", url: "data:text/html,unsafe" },
  ],
  viewerState: { loggedIn: false, following: false, canFollow: false, canManage: false },
};

test("maker SEO URLs normalize legacy origins and keep canonical paths encoded", () => {
  assert.equal(getPublicSiteUrl("javascript:alert(1)"), "https://ravaaj.ir");
  assert.equal(getPublicSiteUrl("https://rawag.ir/path"), "https://ravaaj.ir");
  assert.equal(getPublicSiteUrl("https://www.rawag.ir"), "https://ravaaj.ir");
  assert.equal(getPublicSiteUrl("https://www.ravaaj.ir/path"), "https://ravaaj.ir");
  assert.equal(getMakerCanonicalPath("atelier one"), "/creators/atelier%20one");
  assert.equal(toAbsolutePublicUrl("/people/mina", getPublicSiteUrl("https://rawag.ir")), "https://ravaaj.ir/people/mina");
  assert.equal(toAbsolutePublicUrl("javascript:alert(1)", "https://ravaaj.ir"), null);
  assert.equal(toAbsolutePublicUrl("data:text/html,unsafe", "https://ravaaj.ir"), null);
  assert.equal(toAbsolutePublicUrl("http://127.0.0.1/private", "https://ravaaj.ir"), null);
});

test("maker descriptions are compact and bounded", () => {
  assert.equal(getMakerSeoDescription(profile), "معرفی عمومی آتلیه");
  assert.ok(getMakerSeoDescription({ ...profile, maker: { ...profile.maker, bio: "الف ".repeat(200) } }).length <= 155);
});

test("organization JSON-LD exposes public identity without unsafe sameAs/member URLs", () => {
  const data = buildMakerJsonLd(profile, "https://rawag.ir/path");
  const graph = data["@graph"] as Array<Record<string, unknown>>;
  const page = graph[0];
  const entity = graph[1];
  const members = entity.member as Array<Record<string, unknown>>;

  assert.equal(page["@type"], "ProfilePage");
  assert.equal(entity["@type"], "Organization");
  assert.deepEqual(entity.knowsAbout, ["طراحی صنعتی"]);
  assert.deepEqual(entity.sameAs, [
    "https://atelier.example/about",
    "https://linkedin.com/company/atelier-one",
  ]);
  assert.deepEqual(members[0].worksFor, { "@id": "https://ravaaj.ir/creators/atelier%20one#maker" });
  assert.equal(members[0].url, "https://ravaaj.ir/people/mina");
  assert.equal(members[1].url, undefined);
  assert.doesNotMatch(JSON.stringify(data), /javascript:|data:text|127\.0\.0\.1/);
});

test("personal maker JSON-LD uses Person and colleague instead of false employment claims", () => {
  const personal = buildMakerJsonLd({ ...profile, maker: { ...profile.maker, type: "personal" } }, "https://rawag.ir");
  const entity = personal["@graph"][1] as Record<string, unknown>;
  assert.equal(entity["@type"], "Person");
  assert.equal(entity.member, undefined);
  assert.ok(Array.isArray(entity.colleague));
});
