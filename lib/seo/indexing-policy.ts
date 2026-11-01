const TEST_CAMPAIGN_SLUG = "اپ-مدیریت-نوبت";

export function isTestCampaignSlug(slug: string): boolean {
  return slug.normalize("NFC") === TEST_CAMPAIGN_SLUG;
}
