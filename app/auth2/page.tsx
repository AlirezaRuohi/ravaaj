import { redirect } from "next/navigation";

// مسیر ورود واحد رواج اکنون /auth است. این مسیر قدیمی برای سازگاری ریدایرکت می‌شود.
export default function Auth2RedirectPage() {
  redirect("/auth");
}
