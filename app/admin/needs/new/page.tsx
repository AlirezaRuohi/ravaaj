import NeedSubmitForm from "@/components/needs/NeedSubmitForm";

export default function Page() {
  return (
    <NeedSubmitForm
      embedded
      backHref="/admin/needs"
      successPrimaryHref="/admin/needs"
      successPrimaryLabel="بازگشت به مدیریت نیازها"
      successSecondaryHref="/needs"
      successSecondaryLabel="مشاهده نیازها"
    />
  );
}
