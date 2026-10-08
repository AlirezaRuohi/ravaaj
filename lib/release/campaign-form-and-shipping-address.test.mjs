import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const form = read("components/creator/CampaignSubmitForm.tsx");
const rules = read("lib/campaign-rules.ts");
const campaignData = read("lib/data/campaigns.ts");
const checkout = read("app/(checkout)/payment/gateway/GatewayClient.tsx");
const checkoutApi = read("app/api/hamrahi/[slug]/checkout/route.ts");
const payments = read("app/api/payments/route.ts");
const reconciliation = read("lib/payments/reconciliation.ts");
const receipts = read("lib/data/payments.ts");
const profile = read("app/api/auth/profile/route.ts");
const settlementApi = read("app/api/me/settlement-account/route.ts");
const locationSelect = read("components/forms/BeautifulLocationSelect.tsx");
const schema = read("prisma/schema.prisma");
const initialAddressMigration = read("prisma/migrations/20260719003000_campaign_reward_delivery_and_address_book/migration.sql");
const logicMigration = read("prisma/migrations/20260719190000_campaign_resume_payout_snapshots/migration.sql");
const addressRoute = read("app/api/me/addresses/route.ts");
const accountPanel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
const addressManager = read("app/(dashboard)/me/_components/SavedAddressManager.tsx");
const singleAddressMigration = read("prisma/migrations/20260804193000_single_user_address/migration.sql");
const lifecycle = read("lib/data/campaign-lifecycle.ts");
const publication = read("lib/campaign-publication.ts");
const adminStore = read("lib/admin/store.ts");
const settlementPolicy = read("lib/campaign-settlement.ts");




test("untouched campaign form starts at zero completion", () => {
  const completionBlock = form.match(/const formCompletion = useMemo\(\(\) => \{[\s\S]*?\n  \}, \[deliveryDateIsValid, financialValidation\.ok, form\]\);/)?.[0] ?? "";
  assert.ok(completionBlock, "campaign completion block must exist");
  assert.match(completionBlock, /enteredGoalAmount >= CAMPAIGN_PAYMENT_MIN/);
  assert.match(completionBlock, /hasFundingDetails = form\.allowOpenSupport \|\| form\.rewards\.length > 0/);
  assert.match(completionBlock, /if \(form\.campaignType === "pre-order"\)/);
  assert.doesNotMatch(completionBlock, /Boolean\(form\.durationDays\)/);
  assert.doesNotMatch(completionBlock, /form\.campaignType !== "pre-order" \|\|/);
});

test("campaign form keeps funding setup separate from reward-tier validation", () => {
  assert.match(form, /fundingSetupValidation/);
  assert.match(form, /requireRewards:\s*false/);
  assert.match(form, /financialValidation/);
  assert.match(form, /allowOpenSupport/);
  assert.match(form, /openSupportMinAmount/);
  assert.match(form, /مبلغ این سطح/);
  assert.match(form, /startEdit\(reward\)/);
  assert.match(form, /window\.confirm/);
  assert.match(form, /crypto\.randomUUID\(\)/);
  assert.doesNotMatch(form, /Date\.now\(\)/);
  assert.doesNotMatch(form, /FieldLabel[^\n]*>حداقل مبلغ هدیه/);
  assert.doesNotMatch(form, /bankAccountIban/);
  assert.match(rules, /requireRewards\?: boolean/);
  assert.match(rules, /input\.requireRewards !== false/);
  assert.match(rules, /CAMPAIGN_PAYMENT_MIN = 10_000/);
  assert.match(rules, /campaignTypeRequiresProduct/);
  assert.match(campaignData, /campaignFundingPolicyText/);
  assert.match(campaignData, /endAt:\s*null/);
});


test("reward tiers persist delivery, shipping cost and per-user limits end to end", () => {
  for (const source of [form, rules, campaignData, payments, schema]) {
    assert.match(source, /perUserLimit/);
    assert.match(source, /shippingCost/);
    assert.match(source, /pickupInstructions/);
  }
  assert.match(payments, /userRewardOrders/);
  assert.match(payments, /PerUserLimitError/);
  assert.match(reconciliation, /must not inflate goal progress/);
  assert.match(reconciliation, /rewardShippingCost/);
});


test("physical rewards reuse the single account address", () => {
  assert.match(checkout, /savedAddresses/);
  assert.match(checkout, /selectedSavedAddressId/);
  assert.match(checkout, /BeautifulLocationSelect/);
  assert.match(checkout, /کد پستی ۱۰ رقمی برای ارسال پستی الزامی است/);
  assert.match(checkoutApi, /savedAddress: true/);
  assert.match(checkoutApi, /savedAddresses/);
  assert.match(payments, /currentAddress = await tx\.userAddress\.findFirst/);
  assert.match(payments, /tx\.userAddress\.deleteMany/);
  assert.match(payments, /savedAddressId/);
  assert.match(payments, /storedAddress = await prisma\.userAddress\.findFirst/);
  assert.match(payments, /shippingDetails = \{[\s\S]*recipientName: storedAddress\.recipientName/);
  assert.match(payments, /parseIranLocation\(profileAddress\?\.city\)/);
  assert.match(profile, /tx\.userAddress/);
  assert.match(profile, /deleteMany\(\{ where: \{ userId, NOT: \{ id: currentAddress\.id \} \} \}\)/);
  assert.match(locationSelect, /createPortal/);
  assert.match(schema, /model UserAddress/);
  assert.match(schema, /user_addresses_one_per_user/);
  assert.match(initialAddressMigration, /CREATE TABLE IF NOT EXISTS "user_addresses"/);
  assert.match(logicMigration, /user_addresses_unique_recipient_location/);
  assert.match(singleAddressMigration, /ROW_NUMBER\(\) OVER/);
  assert.match(addressRoute, /recipientName\?: string/);
  assert.match(addressRoute, /recipientPhone\?: string/);
  assert.doesNotMatch(accountPanel, /SavedAddressManager/);
  assert.doesNotMatch(addressManager, /rows\.map|دفترچه آدرس|تا ۱۲ آدرس/);
  assert.match(accountPanel, /<div className="grid gap-4">[\s\S]*>نشانی<\/span>[\s\S]*کد پستی/);
  assert.match(accountPanel, /placeholder="کد پستی ۱۰ رقمی"/);
});


test("shipping address and delivery breakdown are snapshotted onto orders and invoices", () => {
  assert.match(payments, /rewardShippingCost/);
  assert.match(payments, /rewardPickupInstructions/);
  assert.match(payments, /shippingProvince/);
  assert.match(payments, /shippingCity/);
  assert.match(payments, /shippingAddress/);
  assert.match(payments, /postalCode/);
  assert.match(receipts, /deliveryAddress/);
  assert.match(receipts, /shippingCost/);
  assert.match(receipts, /pickupInstructions/);
  assert.match(schema, /rewardShippingCost\s+Int/);
  assert.match(schema, /rewardPickupInstructions\s+String\?/);
});


test("settlement IBAN lives on the creator account rather than the campaign submission", () => {
  assert.match(settlementApi, /settlementIban/);
  assert.match(settlementApi, /settlementIbanStatus/);
  assert.match(form, /\/api\/me\/settlement-account/);
  assert.doesNotMatch(form, /bankAccountIban/);
  assert.match(campaignData, /شماره شبا فقط از تنظیمات حساب تسویه/);
});


test("live campaign money stays settlement-gated while registered sandbox checkout remains testable", () => {
  assert.match(settlementPolicy, /status === "verified" && isValidIranIban/);
  assert.match(payments, /isCreatorSettlementVerified\(creator\?\.metadata\)/);
  assert.match(payments, /isCreatorSettlementVerified\(currentCreator\?\.metadata\)/);
  assert.match(payments, /campaignGatewayCanProcess/);
  assert.match(payments, /campaignWalletCanProcess/);
  assert.match(payments, /پرداخت عملیاتی این همراهی تا تأیید حساب تسویه سازنده در دسترس نیست/);
  assert.match(settlementApi, /paymentBlockedBySettlement: true/);
  assert.match(settlementApi, /campaign-finance:/);
  assert.match(adminStore, /paymentResumedAfterSettlementAt/);
});


test("scheduled publication respects settlement verification and the submitted campaign duration", () => {
  assert.match(lifecycle, /publishCampaignLifecycle/);
  assert.match(publication, /isCreatorSettlementVerified\(creator\?\.metadata\)/);
  assert.match(publication, /normalizeCampaignDuration\(metadata\.durationDays\)/);
  assert.match(publication, /calculateEndAt\(now, durationDays\)/);
  assert.match(publication, /paymentEnabled = settlementVerified && paymentPreference/);
  assert.doesNotMatch(publication, /30 \* 86_400_000/);
});


test("profile locations and the single saved address are validated on the server", () => {
  assert.match(profile, /استان و شهر انتخاب‌شده معتبر نیست/);
  assert.match(profile, /citiesForProvince\(location\.province\)\.includes/);
  assert.match(profile, /currentAddress = await tx\.userAddress\.findFirst/);
  assert.match(profile, /tx\.userAddress\.deleteMany/);
  assert.doesNotMatch(profile, /MAX_SAVED_ADDRESSES/);
  assert.doesNotMatch(payments, /MAX_SAVED_ADDRESSES/);
  assert.match(payments, /user-addresses:/);
  assert.match(payments, /currentAddress = await tx\.userAddress\.findFirst/);
});


test("reward delivery timing and checkout snapshots are structured", () => {
  for (const source of [form, rules, campaignData, payments, schema, logicMigration]) assert.match(source, /deliveryDaysAfterEnd/);
  assert.match(checkoutApi, /deliveryDaysAfterEnd/);
  assert.match(payments, /rewardDeliveryDaysAfterEnd/);
  assert.match(form, /زمان تحویل پس از پایان همراهی/);
});
