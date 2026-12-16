import type { Metadata } from "next";
import { InboxClient } from "../_components/InboxClient";

export const metadata: Metadata = {
  title: "صندوق پیام‌ها | پنل مدیریت رواج",
  description: "مدیریت پیام‌های ارسال‌شده از فرم تماس سایت رواج",
};

export default function Page() {
  return <InboxClient />;
}
