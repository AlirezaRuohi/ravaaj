import { redirect } from "next/navigation";

// منبع حقیقت فرم ثبت محصول داخل داشبورد /me است.
// این مسیر برای سازگاری با لینک‌های قدیمی، کاربر را به همان‌جا هدایت می‌کند.
export default function NewProductRedirectPage() {
  redirect("/me?view=product-submit");
}
