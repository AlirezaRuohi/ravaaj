import { NextResponse } from "next/server";
import { getMediaUploadCapabilities } from "@/lib/media/capabilities";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const capabilities = await getMediaUploadCapabilities();
  return NextResponse.json(capabilities, {
    headers: {
      "Cache-Control": "private, max-age=10, stale-while-revalidate=20",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
