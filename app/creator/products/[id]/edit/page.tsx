import { redirect } from "next/navigation";

// ویرایش محصول هنوز به بک‌اند وصل نشده است؛ تا آن زمان کاربر را به فهرست محصولاتش می‌بریم.
// در فاز دیتابیس، این مسیر فرم ثبت محصول را با داده‌ی پیش‌پرشده‌ی همان محصول رندر می‌کند.
export default function EditProductRedirectPage() {
  redirect("/me?view=products");
}
