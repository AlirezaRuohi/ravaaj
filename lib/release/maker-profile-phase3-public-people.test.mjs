import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const schema = read("prisma/schema.prisma");
const publicRead = read("lib/public-profiles/people.ts");
const publicPage = read("app/people/[username]/page.tsx");
const ownerApi = read("app/api/me/public-profile/route.ts");
const validation = read("lib/public-profiles/validation.ts");
const accountProfileApi = read("app/api/auth/profile/route.ts");
const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
const boundedJson = read("lib/http/bounded-json.ts");

function userPublicProfileModel() {
  return schema.match(/model UserPublicProfile\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
}

test("person pages read through an explicit public whitelist and never fall back to private User profile fields", () => {
  assert.match(publicRead, /publicProfile:\s*\{\s*is:\s*\{\s*visibility:/);
  assert.match(publicRead, /status:\s*"active"/);
  assert.match(publicRead, /mergedIntoUserId:\s*null/);
  assert.match(publicRead, /No fallback to User\.name/);
  for (const privateField of ["phone: true", "email: true", "lastLoginAt: true", "riskLevel: true", "address: true", "postalCode: true"]) {
    assert.doesNotMatch(publicRead, new RegExp(privateField.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("private, unlisted and public visibility semantics are fail-closed", () => {
  assert.match(userPublicProfileModel(), /visibility\s+PublicProfileVisibility\s+@default\(private\)/);
  assert.match(publicRead, /PublicProfileVisibility\.public/);
  assert.match(publicRead, /PublicProfileVisibility\.unlisted/);
  assert.doesNotMatch(publicRead, /PublicProfileVisibility\.private/);
  assert.match(publicPage, /visibility === PublicProfileVisibility\.public/);
  assert.match(publicPage, /robots:\s*\{\s*index:\s*indexable,\s*follow:\s*indexable\s*\}/);
  assert.match(ownerApi, /USERNAME_REQUIRED/);
  assert.match(ownerApi, /PUBLIC_PROFILE_INCOMPLETE/);
  assert.match(ownerApi, /publicCreatorProfileIssues/);
  assert.match(ownerApi, /fieldErrors/);
  assert.match(publicRead, /isPublicCreatorProfileReadable/);
});

test("owner mutations are same-origin, rate-limited, size-bounded and no-store", () => {
  assert.match(ownerApi, /isSameOriginMutation\(request\)/);
  assert.match(ownerApi, /authenticatedWriteRateLimit\("public-profile"/);
  assert.match(ownerApi, /MAX_BODY_BYTES = 32 \* 1024/);
  assert.match(ownerApi, /Cache-Control", "private, no-store/);
  assert.match(ownerApi, /readBoundedJsonObject\(request, MAX_BODY_BYTES\)/);
  assert.match(ownerApi, /bodyResult\.status/);
  assert.doesNotMatch(ownerApi, /request\.text\(\)/);
  assert.match(boundedJson, /totalBytes \+= value\.byteLength/);
  assert.match(boundedJson, /totalBytes > safeMaxBytes/);
});

test("external URLs and automatically loaded avatars use strict public-profile validation", () => {
  assert.match(ownerApi, /normalizePublicHttpUrl/);
  assert.match(ownerApi, /normalizePublicAvatarRef/);
  assert.match(validation, /normalizeReadyAvatarId/);
  assert.match(validation, /normalizePublicImageUrl\(raw\)/);
  assert.match(validation, /public\.blob\.vercel-storage\.com/);
  assert.match(publicPage, /rel="ugc nofollow noopener noreferrer"/);
  assert.doesNotMatch(publicRead, /\bfetch\s*\(/);
});

test("copying private account fields into a public draft is explicit and owner-only", () => {
  assert.match(ownerApi, /accountSuggestions/);
  assert.match(ownerApi, /They never become public unless/);
  assert.match(editor, /کپی از اطلاعات حساب/);
  assert.match(editor, /تا زمانی که ذخیره نکنی عمومی نمی‌شود/);
  assert.match(editor, /method: "PATCH"/);
});

test("public team affiliations require consent, visibility and a genuinely public maker workspace", () => {
  assert.match(publicRead, /status:\s*"active"/);
  assert.match(publicRead, /consentVisible:\s*true/);
  assert.match(publicRead, /managerVisible:\s*true/);
  assert.match(publicRead, /consentAt:\s*\{\s*not:\s*null\s*\}/);
  assert.match(publicRead, /type:\s*"organization"/);
  assert.match(publicRead, /products:\s*\{\s*some:/);
  assert.match(publicRead, /campaigns:\s*\{\s*some:/);
});

test("removing a username fails closed and invalidates old public profile paths", () => {
  assert.match(accountProfileApi, /userPublicProfile\.updateMany/);
  assert.match(accountProfileApi, /visibility:\s*\{\s*not:\s*PublicProfileVisibility\.private\s*\}/);
  assert.match(accountProfileApi, /data:\s*\{\s*visibility:\s*PublicProfileVisibility\.private\s*\}/);
  assert.match(accountProfileApi, /revalidatePath\(`\/people\/\$\{encodeURIComponent\(existingAccount\.username\)\}`\)/);
  assert.match(accountProfileApi, /revalidatePath\(`\/people\/\$\{encodeURIComponent\(user\.username\)\}`\)/);
});

test("public avatar storage is explicitly an avatar reference while preserving the released database column", () => {
  assert.match(userPublicProfileModel(), /avatarRef\s+String\?\s+@map\("avatarUrl"\)/);
  assert.doesNotMatch(userPublicProfileModel(), /\navatarUrl\s/);
});
