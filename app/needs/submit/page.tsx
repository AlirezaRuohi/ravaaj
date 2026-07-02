import { redirect } from "next/navigation";

// منبع حقیقت فرم ثبت نیاز داخل داشبورد /me است.
export default function SubmitNeedRedirectPage() {
  redirect("/me?view=need-submit");
}
