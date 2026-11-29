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
  "app/api/me/wallet/topup/route.ts",
  "app/api/needs/route.ts",
  "app/api/me/workspaces/[id]/team/invites/route.ts",
  "app/api/me/public-profile/route.ts",
  "app/api/auth/email/request/route.ts",
  "app/api/auth/email/verify/route.ts",
  "app/api/auth/password-login/route.ts",
  "app/api/auth/password-change/route.ts",
  "app/api/auth/request-otp/route.ts",
  "app/api/auth/verify-otp/route.ts",
  "app/api/me/security/password/route.ts",
  "app/api/payments/route.ts",
  "app/api/campaigns/route.ts",
  "app/api/campaigns/[slug]/route.ts",
  "app/api/products/route.ts",
  "app/api/products/[slug]/route.ts",
  "app/api/needs/[slug]/route.ts",
  "app/api/me/addresses/route.ts",
  "app/api/me/workspaces/[id]/billing/route.ts",
  "app/api/me/workspaces/[id]/payout-accounts/route.ts",
  "app/api/me/workspaces/invites/route.ts",
  "app/api/me/workspaces/route.ts",
  "app/api/me/revenue/promotions/route.ts",
  "app/api/me/revenue/subscriptions/route.ts",
  "app/api/me/notification-settings/route.ts",
  "app/api/contact/route.ts",
  "app/api/newsletter/route.ts",
  "app/api/me/shortcuts/route.ts",
  "app/api/campaigns/[slug]/discussion-settings/route.ts",
  "app/api/me/need-refund-requests/route.ts",
  "app/api/products/[slug]/updates/route.ts",
  "app/api/creators/[slug]/discussions/route.ts",
  "app/api/products/[slug]/discussions/route.ts",
  "app/api/needs/[slug]/discussions/route.ts",
  "app/api/hamrahi/[slug]/discussions/route.ts",
];

test("mutating JSON endpoints use the streaming bounded object reader", () => {
  for (const path of boundedMutationRoutes) {
    const source = read(path);
    assert.match(source, /readBoundedJsonObject\s*\(/, path);
    assert.doesNotMatch(source, /\b(?:request|req)\.(?:json|text)\s*\(/, path);
  }
});

test("ticket mutations use a shared bounded reader for JSON and multipart requests", () => {
  for (const path of [
    "app/api/me/support/route.ts",
    "app/api/me/support/[id]/messages/route.ts",
    "app/api/admin/tickets/[id]/reply/route.ts",
  ]) {
    const source = read(path);
    assert.match(source, /readTicketPayload\s*\(/, path);
    assert.doesNotMatch(source, /\b(?:request|req)\.(?:json|text|formData)\s*\(/, path);
  }
  const reader = read("lib/support/attachments.ts");
  assert.match(reader, /readBoundedJsonObject\(request, 24 \* 1024\)/);
  assert.match(reader, /request\.body\.pipeThrough/);
  assert.match(reader, /bytes > MAX_FORM_BYTES/);
  assert.match(reader, /new Response\(limited,[^\n]+\)\.formData\(\)/);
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

test("auth and public email flows use the shared strict email validator", () => {
  assert.match(read("lib/auth/identity.ts"), /isValidEmailAddress/);
  assert.match(read("app/api/auth/email/request/route.ts"), /isValidEmailAddress/);
  assert.match(read("app/api/auth/email/verify/route.ts"), /isValidEmailAddress/);
  assert.match(read("app/api/newsletter/route.ts"), /isValidEmailAddress/);
});

test("address and workspace mutations validate types and field bounds before persistence", () => {
  assert.match(read("app/api/me/addresses/route.ts"), /isValidIranianPostalCode/);
  assert.match(read("app/api/me/addresses/route.ts"), /isValidIranianMobile/);
  assert.match(read("app/api/me/workspaces/[id]/billing/route.ts"), /isValidTextInput/);
  assert.match(read("app/api/me/workspaces/[id]/payout-accounts/route.ts"), /isValidIranIban/);
  assert.match(read("app/api/me/workspaces/invites/route.ts"), /isValidTextInput\(raw/);
});

test("discussion and demand mutations reject malformed payload fields", () => {
  for (const path of [
    "app/api/creators/[slug]/discussions/route.ts",
    "app/api/products/[slug]/discussions/route.ts",
    "app/api/needs/[slug]/discussions/route.ts",
    "app/api/hamrahi/[slug]/discussions/route.ts",
  ]) {
    assert.match(read(path), /isValidTextInput\(body\.question/);
  }
  const retired = read("app/api/needs/[slug]/willing-to-pay/route.ts");
  assert.match(retired, /NEED_WILLINGNESS_RETIRED/);
  assert.match(retired, /status: 410/);
  assert.doesNotMatch(retired, /needDemandSignal\.(?:create|upsert|update)/);
  assert.match(read("app/api/campaigns/[slug]/discussion-settings/route.ts"), /typeof body\.closed !== "boolean"/);
});
