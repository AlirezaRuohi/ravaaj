import { redirect } from "next/navigation";

// منبع حقیقت فرم ساخت همراهی/کمپین داخل داشبورد /me است.
export default function NewCampaignRedirectPage() {
  redirect("/me?view=hamrahi-submit");
}
