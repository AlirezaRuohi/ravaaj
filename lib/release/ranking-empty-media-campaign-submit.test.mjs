import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("ranking current and history show a consistent no-image state, including broken media", () => {
  const main = source("app/ranking/RankingClient.tsx");
  const history = source("app/ranking/RankingHistory.tsx");
  const visual = source("components/ranking/RankingVisualMedia.tsx");
  assert.match(main, /<RankingVisualMedia/);
  assert.match(history, /<RankingVisualMedia/);
  assert.match(visual, /بدون تصویر/);
  assert.match(visual, /!image \|\| failed/);
  assert.match(visual, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.doesNotMatch(main, /item\.title\.slice\(0, 1\)/);
  assert.doesNotMatch(history, /item\.title\.slice\(0, 1\)/);
});

test("users may submit a pending-review campaign without verified creator, but cannot activate payments", () => {
  const route = source("app/api/campaigns/route.ts");
  const data = source("lib/data/campaigns.ts");
  const publication = source("lib/campaign-publication.ts");
  const checkout = source("app/api/hamrahi/[slug]/checkout/route.ts");
  assert.match(route, /const user = await getCurrentUser\(\)/);
  assert.match(route, /resolveContentWorkspaceForUser\(user\.id, body\.ownerWorkspaceId\)/);
  assert.match(route, /dbCreateCampaign\(body as CampaignSubmission/);
  assert.doesNotMatch(route, /CREATOR_VERIFICATION_REQUIRED|creatorVerified/);
  assert.match(data, /status: ReviewStatus\.pending_review/);
  assert.match(data, /paymentEnabled: false/);
  assert.match(publication, /CREATOR_VERIFICATION_REQUIRED/);
  assert.match(publication, /creatorVerification\?\.verification === "verified"/);
  assert.match(publication, /const paymentEnabled = settlementVerified && paymentPreference/);
  assert.match(checkout, /paymentEnabled|canInteract|settlement|CAMPAIGN/i);
});
