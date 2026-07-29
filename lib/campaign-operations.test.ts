import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const adminStore = readFileSync(new URL("./admin/store.ts", import.meta.url), "utf8");
const adminCoreQuery = readFileSync(new URL("./admin/core-entity-query.ts", import.meta.url), "utf8");
const contentRoute = readFileSync(new URL("../app/api/hamrahi/[slug]/content/route.ts", import.meta.url), "utf8");
const adminRoute = readFileSync(new URL("../app/api/admin/[[...route]]/route.ts", import.meta.url), "utf8");
const lifecycle = readFileSync(new URL("./data/campaign-lifecycle.ts", import.meta.url), "utf8");
const updatesRoute = readFileSync(new URL("../app/api/hamrahi/[slug]/updates/route.ts", import.meta.url), "utf8");
const mediaManager = readFileSync(new URL("../components/hamrahi/CampaignMediaManager.tsx", import.meta.url), "utf8");
const clientUpload = readFileSync(new URL("./media/client-upload.ts", import.meta.url), "utf8");
const ownershipPolicy = readFileSync(new URL("./media/ownership-policy.ts", import.meta.url), "utf8");
const communitySections = readFileSync(new URL("../components/hamrahi/CampaignCommunitySections.tsx", import.meta.url), "utf8");
const campaignSubmitForm = readFileSync(new URL("../components/creator/CampaignSubmitForm.tsx", import.meta.url), "utf8");
const mediaManagement = readFileSync(new URL("./admin/media-management.ts", import.meta.url), "utf8");
const campaignCreateRoute = readFileSync(new URL("../app/api/campaigns/route.ts", import.meta.url), "utf8");

test("admin comments operate on real discussions", () => {
  // Listing was moved to the paginated core-query module in phase 2; create
  // and update remain in the mutation store. Assert the real normalized table
  // across the two modules instead of coupling the test to one file.
  assert.match(adminCoreQuery, /prisma\.discussion\.findMany/);
  assert.match(adminStore, /prisma\.discussion\.create/);
  assert.match(adminStore, /prisma\.discussion\.update/);
});

test("campaign media route supports add, edit and delete", () => {
  assert.match(contentRoute, /value === "media"/);
  assert.match(contentRoute, /export async function PATCH/);
  assert.match(contentRoute, /export async function DELETE/);
  assert.match(contentRoute, /export async function PUT/);
});

test("admin can manage real campaign order fulfillment", () => {
  assert.match(adminStore, /updateAdminCampaignOrder/);
  assert.match(adminStore, /FULFILLMENT_STATUSES/);
  assert.match(adminRoute, /tail === "orders"/);
});

test("lifecycle reconciles failed campaigns with bounded daily work", () => {
  assert.match(lifecycle, /"successful",\s*"failed",\s*"ended"/);
  assert.match(lifecycle, /deadlineAt/);
  assert.match(lifecycle, /nearEndCursor/);
  assert.match(lifecycle, /reconcileCursor/);
  assert.match(lifecycle, /campaign_ending_soon/);
  assert.doesNotMatch(lifecycle, /while \(true\)/);
});

test("historical reward snapshots are written on payment", () => {
  const paymentRoute = readFileSync(new URL("../app/api/payments/route.ts", import.meta.url), "utf8");
  assert.match(paymentRoute, /rewardTitle:/);
  assert.match(paymentRoute, /rewardRequiresShipping:/);
  assert.match(paymentRoute, /rewardDeliveryEstimate:/);
});


test("campaign updates and structured content support edit and reorder", () => {
  assert.match(updatesRoute, /export async function PATCH/);
  assert.match(updatesRoute, /export async function DELETE/);
  assert.match(updatesRoute, /export async function PUT/);
  assert.match(communitySections, /method: "PUT"/);
  assert.match(communitySections, /ذخیره تغییرات/);
});

test("campaign discussions load replies lazily and allow replies", () => {
  assert.match(communitySections, /loadMoreReplies/);
  assert.match(communitySections, /submitReply/);
  assert.match(communitySections, /نمایش همه پاسخ‌ها/);
});

test("campaign media manager uploads files instead of asking for a raw url", () => {
  assert.match(mediaManager, /uploadManagedMedia/);
  assert.match(clientUpload, /handleUploadUrl:\s*"\/api\/upload\/client"/);
  assert.match(clientUpload, /fetch\("\/api\/upload\/finalize"/);
  assert.doesNotMatch(mediaManager, /placeholder=.*https:\/\//);
});

test("new campaign uploads bind to the user before campaign creation", () => {
  assert.match(campaignSubmitForm, /entityType", isEditing \? "campaign" : "user"/);
  assert.match(campaignSubmitForm, /entityId", isEditing \? editSlug : "self"/);
  assert.match(mediaManagement, /ownerId === "self"/);
  assert.match(mediaManagement, /ownerType === "user" \|\| ownerType === "creator"/);
  assert.match(mediaManagement, /ownerType = "user";\s*ownerId = ctx\.userId/);
  assert.match(mediaManagement, /decideUserMediaOwnerAccess/);
  assert.match(ownershipPolicy, /if \(input\.ownerType === "user"\)/);
  assert.match(ownershipPolicy, /input\.requestedOwnerId !== input\.userId/);
  assert.match(campaignCreateRoute, /reassignUserManagedMediaOwnerFromValue/);
  assert.match(mediaManagement, /cleanStr\(data\.uploaderUserId \?\? data\.uploadedById\) !== userId/);
});

test("campaign submission separates open support from fixed reward levels", () => {
  const campaignRules = readFileSync(new URL("./campaign-rules.ts", import.meta.url), "utf8");
  const campaignData = readFileSync(new URL("./data/campaigns.ts", import.meta.url), "utf8");
  assert.match(campaignSubmitForm, /allowOpenSupport/);
  assert.match(campaignSubmitForm, /openSupportMinAmount/);
  assert.match(campaignSubmitForm, /مبلغ این سطح/);
  assert.match(campaignSubmitForm, /حمایت بدون هدیه/);
  assert.doesNotMatch(campaignSubmitForm, /FieldLabel[^\n]*>حداقل مبلغ هدیه/);
  assert.match(campaignRules, /validateCampaignFinancialTerms/);
  assert.match(campaignRules, /campaignAllowedRewardKinds/);
  assert.match(campaignData, /campaignFundingPolicyText/);
  assert.match(campaignData, /endAt:\s*null/);
});

test("physical reward checkout collects and persists a structured Iranian address", () => {
  const checkout = readFileSync(new URL("../app/(checkout)/payment/gateway/GatewayClient.tsx", import.meta.url), "utf8");
  const checkoutApi = readFileSync(new URL("../app/api/hamrahi/[slug]/checkout/route.ts", import.meta.url), "utf8");
  const paymentRoute = readFileSync(new URL("../app/api/payments/route.ts", import.meta.url), "utf8");
  const paymentData = readFileSync(new URL("./data/payments.ts", import.meta.url), "utf8");
  const profileRoute = readFileSync(new URL("../app/api/auth/profile/route.ts", import.meta.url), "utf8");
  assert.match(checkout, /savedAddress/);
  assert.match(checkout, /addressModalOpen/);
  assert.match(checkout, /IRAN_PROVINCES/);
  assert.match(checkout, /citiesForProvince/);
  assert.match(checkoutApi, /savedAddress/);
  assert.match(paymentRoute, /shippingProvince/);
  assert.match(paymentRoute, /shippingCity/);
  assert.match(paymentRoute, /shippingAddress/);
  assert.match(paymentRoute, /saveShippingAddress/);
  assert.match(paymentData, /deliveryAddress/);
  assert.match(profileRoute, /address/);
  assert.match(profileRoute, /postalCode/);
});
