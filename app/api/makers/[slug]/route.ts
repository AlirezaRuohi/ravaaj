import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getPublicMakerProfile } from "@/lib/public-profiles/makers";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewerUserId = await getSessionUserId();
  const profile = await getPublicMakerProfile(slug, { viewerUserId });
  if (!profile) {
    return NextResponse.json({ message: "سازنده پیدا نشد." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  }
  return NextResponse.json(profile, { headers: { "Cache-Control": "private, no-store" } });
}
