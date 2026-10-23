import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
const editor = read("app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx");
const api = read("app/api/me/public-profile/route.ts");
const organization = read("components/identity/WorkspaceIdentityEditor.tsx");

test("creator links belong to public identity and not private account settings", () => {
  assert.doesNotMatch(account, /account-creator-(?:website|linkedin)|creatorLinksLoading|websiteUrl: form.websiteUrl|linkedinUrl: form.linkedinUrl/);
  assert.match(editor, /id="public-creator-website"/);
  assert.match(editor, /id="public-creator-linkedin"/);
  assert.match(editor, /label="وب‌سایت یا سامانه سازنده"/);
  assert.match(editor, /label="لینکدین سازنده"/);
  assert.match(editor, /socialLinks\.filter\(\(social\) => social\.kind !== "linkedin"\)/);
  assert.match(organization, /label="وب‌سایت یا سامانه سازنده"/);
  assert.match(organization, /label="لینکدین سازنده"/);
});

test("public identity loads previously stored creator links and saves both owner and creator records together", () => {
  assert.match(api, /await ensurePersonalWorkspaceForUser\(userId\)/);
  assert.match(api, /if \(!profile\.websiteUrl\) profile\.websiteUrl = normalizePublicHttpUrl\(workspace\?\.websiteUrl\)/);
  assert.match(api, /const workspaceLinkedin = normalizePublicSocialLinks/);
  assert.match(api, /await prisma\.\$transaction\(async \(tx\) =>/);
  assert.match(api, /await tx\.userPublicProfile\.upsert/);
  assert.match(api, /await tx\.workspace\.update/);
  assert.match(api, /await tx\.workspacePublicProfile\.upsert/);
  assert.match(api, /revalidatePath\(`\/creators\/\$\{encodeURIComponent\(creatorSlug\)\}\`\)/);
});
