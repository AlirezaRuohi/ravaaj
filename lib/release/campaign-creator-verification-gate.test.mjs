import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("campaign submission form blurs and disables its actual fields until selected publisher is verified", () => {
  const form = src("components/creator/CampaignSubmitForm.tsx");
  const gate = src("components/creator/CampaignCreatorVerificationGate.tsx");
  assert.match(form, /<CampaignCreatorVerificationGate key=\{ownerWorkspaceId \?\? "unselected"\} workspaceId=\{ownerWorkspaceId\} enabled=\{!isEditing\}>/);
  assert.match(form, /<PublisherIdentitySelector[\s\S]*?<CampaignCreatorVerificationGate/);
  assert.match(gate, /inert=\{!isVerified\}/);
  assert.match(gate, /blur-\[3px\]/);
  assert.match(gate, /snapshot\.status === "ready" && snapshot\.state === "verified"/);
  assert.match(gate, /"در حال بررسی شرایط ثبت همراهی"/);
  assert.match(gate, /"برای ثبت همراهی، احراز سازنده را تکمیل کن"/);
  assert.match(gate, /missing\.map/);
  assert.match(gate, /\/me\?view=account/);
  assert.match(gate, /cache: "no-store"/);
  assert.match(gate, /controller\.abort\(\)/);
  assert.doesNotMatch(gate, /overflow-y-auto/);
});

test("selected workspace KYC is authenticated and authorized; legacy account endpoints stay available", () => {
  const route = src("app/api/me/creator-verification/route.ts");
  assert.match(route, /assertWorkspaceContentAccess\(userId, requestedWorkspaceId\)/);
  assert.match(route, /new URL\(request\.url\)\.searchParams\.get\("workspaceId"\)/);
  assert.match(route, /verificationSnapshot\(userId, workspaceId\)/);
  assert.match(route, /const workspaceId = body &&/);
  assert.match(route, /submitWorkspaceVerification\(userId, workspaceId\)/);
  assert.match(route, /WORKSPACE_SCHEMA_PENDING_CODE/);
  assert.match(route, /withApiErrors\(/);
  assert.match(route, /async function legacyVerificationSnapshot/);
  assert.match(route, /export async function POST\(request: Request\)/);
});

test("user approval and payment checks still block publishing without verified creator and settlement account", () => {
  const publication = src("lib/campaign-publication.ts");
  const creation = src("lib/data/campaigns.ts");
  assert.match(publication, /CREATOR_VERIFICATION_REQUIRED/);
  assert.match(publication, /creatorVerification\?\.verification === "verified"/);
  assert.match(publication, /const paymentEnabled = settlementVerified && paymentPreference/);
  assert.match(creation, /status: ReviewStatus\.pending_review/);
  assert.match(creation, /paymentEnabled: false/);
});
