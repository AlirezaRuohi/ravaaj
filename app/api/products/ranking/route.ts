import { NextResponse } from "next/server";
import { listRankedProducts, listProductGrowth } from "@/lib/data/ranking";

export const dynamic = "force-dynamic";

export async function GET() {
  const [ranking, growth] = await Promise.all([listRankedProducts(), listProductGrowth()]);
  return NextResponse.json({ ranking, growth });
}
