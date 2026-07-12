import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      ok: false,
      error: "این Cron منسوخ شده است. نگهداری رسانه فقط در Cron روزانه اجرا می‌شود.",
    },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
