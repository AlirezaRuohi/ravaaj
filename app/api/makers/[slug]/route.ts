import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getPublicMakerProfile } from "@/lib/public-profiles/makers";

export const dynamic = "force-dynamic";

const PUBLIC_API_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewerUserId = await getSessionUserId();
  const profile = await getPublicMakerProfile(slug, { viewerUserId });
  if (!profile) {
    return NextResponse.json({ message: "سازنده پیدا نشد." }, { status: 404, headers: PUBLIC_API_HEADERS });
  }
  return NextResponse.json(profile, { headers: PUBLIC_API_HEADERS });
}
