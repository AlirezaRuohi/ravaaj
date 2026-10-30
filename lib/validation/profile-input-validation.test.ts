import assert from "node:assert/strict";
import test from "node:test";
import {
  validateAccountProfileInput,
  validateCompleteProfileInput,
  validatePublicProfileTextInput,
  validatePublicTeamInviteInput,
  validatePublicTeamMemberInput,
  validateWorkspaceIdentityInput,
} from "./profile-input-validation";

const fields = (issues: Array<{ field: string }>) => new Set(issues.map((issue) => issue.field));

test("account profile fields reject malformed names, address data and invalid locations", () => {
  assert.deepEqual(validateAccountProfileInput({
    name: "علی اصغر شریعت حسینی",
    city: "تهران، تهران",
    address: "خیابان نمونه، پلاک ۱۲، واحد ۳",
    postalCode: "۱۲۳۴۵۶۷۸۹۰",
    bio: "معرفی کوتاه معتبر",
  }), []);
  assert.deepEqual(fields(validateAccountProfileInput({
    name: "نام123",
    city: "تهران، شهر نامعتبر",
    address: "کوتاه",
    postalCode: "۱۲۳۴۵",
    bio: "x".repeat(401),
  })), new Set(["name", "city", "address", "postalCode", "bio"]));
  assert.equal(fields(validateAccountProfileInput({ address: 12345678901 })).has("address"), true);
});

test("workspace identity rejects overlong text, untrusted images and unsafe links", () => {
  assert.deepEqual(validateWorkspaceIdentityInput({
    displayName: "فرجاد سامانه شریف",
    bio: "توضیح مجموعه",
    avatar: "https://public.blob.vercel-storage.com/logo.png",
    websiteUrl: "https://example.com",
    linkedinUrl: "https://www.linkedin.com/company/example",
    organizationType: "company",
    industry: "فناوری",
    city: "تهران",
  }), []);
  assert.deepEqual(fields(validateWorkspaceIdentityInput({
    displayName: "x",
    bio: "x".repeat(1001),
    avatar: "https://evil.example/logo.png",
    websiteUrl: "javascript:alert(1)",
    linkedinUrl: "https://evil.example/profile",
    organizationType: "unknown",
    industry: "x".repeat(121),
    city: "x".repeat(81),
  })), new Set(["displayName", "bio", "avatar", "websiteUrl", "linkedinUrl", "organizationType", "industry", "city"]));
});

test("public profile text fields reject oversized and control-character content", () => {
  assert.deepEqual(validatePublicProfileTextInput({
    displayName: "نام عمومی",
    headline: "طراح محصول",
    bio: "خط اول\nخط دوم",
    publicCity: "تهران",
  }), []);
  assert.deepEqual(fields(validatePublicProfileTextInput({
    displayName: "x".repeat(101),
    headline: "عنوان\u0000نامعتبر",
    bio: "x".repeat(1201),
    publicCity: "x".repeat(101),
  })), new Set(["displayName", "headline", "bio", "publicCity"]));
});

test("public team invitations require valid recipients and bounded public details", () => {
  assert.deepEqual(validatePublicTeamInviteInput({
    identifier: "person@example.com",
    displayName: "نام همکار",
    publicTitle: "طراح محصول",
    publicBio: "معرفی همکار",
    portfolioUrl: "https://example.com/work",
    websiteUrl: "example.com",
  }), []);
  assert.deepEqual(fields(validatePublicTeamInviteInput({
    identifier: "person@example.com".repeat(20),
    displayName: "x",
    publicTitle: "",
    publicBio: "x".repeat(1201),
    portfolioUrl: "http://localhost/private",
    websiteUrl: "javascript:alert(1)",
    avatarUrl: "https://evil.example/avatar.png",
  })), new Set(["identifier", "displayName", "publicTitle", "publicBio", "portfolioUrl", "websiteUrl", "avatarUrl"]));
});

test("public team edits validate each supplied field without rejecting unrelated partial actions", () => {
  assert.deepEqual(validatePublicTeamMemberInput({ managerVisible: false }), []);
  assert.deepEqual(validatePublicTeamMemberInput({
    displayName: "نام عضو",
    publicTitle: "عنوان",
    publicBio: "معرفی",
    portfolioUrl: "https://example.com/work",
    websiteUrl: "https://example.com",
    publicOrder: 4,
  }), []);
  assert.deepEqual(fields(validatePublicTeamMemberInput({
    displayName: "x",
    publicTitle: "x".repeat(141),
    publicBio: "x".repeat(1201),
    portfolioUrl: "https://localhost",
    websiteUrl: "javascript:alert(1)",
    managerVisible: "false",
    publicOrder: "5",
    remove: "true",
  })), new Set(["displayName", "publicTitle", "publicBio", "portfolioUrl", "websiteUrl", "managerVisible", "publicOrder", "remove"]));
  assert.deepEqual(validatePublicTeamMemberInput({ displayName: undefined, managerVisible: false }), []);
});

test("initial profile completion applies the same strict personal and organization rules", () => {
  assert.deepEqual(validateCompleteProfileInput({ name: "علی رضایی", accountMode: "personal" }), []);
  assert.deepEqual(validateCompleteProfileInput({
    name: "نام123",
    accountMode: "business",
    organizationName: "x",
    organizationType: "invalid",
    organizationIndustry: "x".repeat(121),
    organizationCity: "تهران",
    organizationWebsite: "https://localhost",
  }).map((issue) => issue.field).sort(), ["name", "organizationIndustry", "organizationName", "organizationType", "organizationWebsite"]);
});
