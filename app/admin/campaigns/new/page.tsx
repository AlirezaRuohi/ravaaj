import CampaignSubmitForm from "@/components/creator/CampaignSubmitForm";

export default function Page() {
  return (
    <CampaignSubmitForm
      embedded
      backHref="/admin/campaigns"
      successPrimaryHref="/admin/campaigns"
      successPrimaryLabel="بازگشت به مدیریت همراهی‌ها"
      successSecondaryHref="/hamrahi"
      successSecondaryLabel="مشاهده همراهی‌ها"
    />
  );
}
