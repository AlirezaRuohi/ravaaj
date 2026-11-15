import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbUpdateDiscussion, dbDeleteDiscussion } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("need-discussion-edit", userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { question?: string };
  const result = await dbUpdateDiscussion(userId, discussionId, body.question ?? "");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });

  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("need-discussion-delete", userId, { limit: 30 });
  if (limited) return limited;
  const result = await dbDeleteDiscussion(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });

  });
}
