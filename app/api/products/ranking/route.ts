import { NextResponse } from "next/server";
import { listRankedProducts } from "@/lib/data/ranking";

export const dynamic = "force-dynamic";

export async function GET() {
  const ranking = await listRankedProducts();
  return NextResponse.json({ ranking });
}
