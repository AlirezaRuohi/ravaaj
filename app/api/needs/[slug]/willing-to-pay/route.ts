import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  return NextResponse.json({
    active: false,
    amount: null,
    loggedIn: Boolean(userId),
    retired: true,
    message: "اعلام تمایل به پرداخت متوقف شده است؛ حمایت مالی فقط با پرداخت واقعی تأییدشده ثبت می‌شود.",
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST() {
  return withPublicDiscoveryMutation(async () => {
  return NextResponse.json({
    code: "NEED_WILLINGNESS_RETIRED",
    message: "ثبت تمایل به پرداخت دیگر فعال نیست. از گزینه حمایت مالی در صفحه نیاز استفاده کن.",
  }, { status: 410 });

  });
}
