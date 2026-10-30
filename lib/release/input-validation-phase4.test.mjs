import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path) {
  return readFileSync(new URL("../../" + path, import.meta.url), "utf8");
}

const boundedMutationRoutes = [
  "app/api/auth/complete-profile/route.ts",
  "app/api/auth/profile/route.ts",
  "app/api/me/workspaces/[id]/route.ts",
  "app/api/me/workspaces/[id]/team/members/[memberId]/route.ts",
  "app/api/admin/payment-gateways/route.ts",
  "app/api/me/products/[slug]/growth/route.ts",
  "app/api/products/[slug]/feedback/route.ts",
  "app/api/me/settlement-account/route.ts",
  "app/api/me/support/route.ts",
  "app/api/me/support/[id]/messages/route.ts",
  "app/api/me/wallet/topup/route.ts",
  "app/api/needs/route.ts",
  "app/api/me/workspaces/[id]/team/invites/route.ts",
  "app/api/me/public-profile/route.ts",
];

test("mutating JSON endpoints use the streaming bounded object reader", () => {
  for (const path of boundedMutationRoutes) {
    const source = read(path);
    assert.match(source, /readBoundedJsonObject\s*\(/, path);
    assert.doesNotMatch(source, /\b(?:request|req)\.(?:json|text)\s*\(/, path);
  }
});

test("primary submission forms use the shared client/server validators", () => {
  assert.match(read("components/needs/NeedSubmitForm.tsx"), /validateNeedSubmission/);
  assert.match(read("components/creator/IdeaSubmitForm.tsx"), /validateNeedSubmission/);
  assert.match(read("components/creator/ProductSubmitForm.tsx"), /validateProductSubmission/);
  assert.match(read("components/creator/CampaignSubmitForm.tsx"), /validateCampaignSubmission/);
});

test("payment gateway validation is shared by the admin form and API", () => {
  const client = read("app/admin/_components/PaymentGatewaysAdminClient.tsx");
  const route = read("app/api/admin/payment-gateways/route.ts");
  const validator = read("lib/payments/gateway-input-validation.ts");
  assert.match(client, /parsePaymentGatewayInput\(form/);
  assert.match(route, /parsePaymentGatewayInput\(bodyResult\.value/);
  assert.match(validator, /Number\.isSafeInteger/);
  assert.match(validator, /allowedUserIds\.length > 1000/);
  assert.match(validator, /gatewayProviderImplemented/);
});

test("growth tool validation is shared by browser and server paths", () => {
  const client = read("app/(dashboard)/me/products/[slug]/growth/GrowthToolsClient.tsx");
  const service = read("lib/revenue/growth-tools.ts");
  const validator = read("lib/revenue/growth-tools-validation.ts");
  assert.match(client, /validateGrowthToolPayload\(tool, body/);
  assert.match(service, /validateGrowthToolPayload\(input\.tool, input\.body, "create"\)/);
  assert.match(service, /validateGrowthToolPayload\(input\.tool, input\.body, "update"\)/);
  assert.match(validator, /parseGrowthFeedbackRating/);
  assert.match(validator, /isValidIsoDateTime/);
});

test("scheduled product publication and campaign delivery use the shared strict ISO date validator", () => {
  assert.match(read("lib/products/submission-validation.ts"), /isValidIsoDateTime\(scheduledAt\)/);
  assert.match(read("lib/campaign-submission-validation.ts"), /isValidIsoDateTime\(value\)/);
  assert.match(read("components/creator/CampaignSubmitForm.tsx"), /validateCampaignSubmission\(payload/);
  assert.match(read("lib/validation/input-validation.ts"), /export function isValidIsoDateTime/);
});

test("need submission validation rejects coercion of identifiers and urgency", () => {
  const source = read("lib/needs/submission-validation.ts");
  assert.doesNotMatch(source, /String\(input\.slug\)/);
  assert.doesNotMatch(source, /String\(input\.urgency\)/);
  assert.match(source, /isValidTextInput\(input\.ownerWorkspaceId/);
});
