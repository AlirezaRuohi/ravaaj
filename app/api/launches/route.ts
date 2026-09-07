import { NextResponse } from "next/server";
import { dbListUpcomingLaunches } from "@/lib/data/products";

export const dynamic = "force-dynamic";

// رونمایی‌های بعدی: محصول‌هایی که تاریخِ لانچشان در آینده است (به‌علاوهٔ تعداد منتظران).
export async function GET() {
  const launches = await dbListUpcomingLaunches();
  return NextResponse.json(
    { launches },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
