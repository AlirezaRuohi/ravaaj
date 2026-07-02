import { NextResponse } from "next/server";
import { dbAddReaction, dbGetUserReaction } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ reacted: false, loggedIn: false });
  const reactionKey = await dbGetUserReaction(slug, userId);
  return NextResponse.json({ reacted: Boolean(reactionKey), reactionKey, loggedIn: true });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { reactionKey?: string };
  const userId = (await getSessionUserId()) ?? undefined;
  const result = await dbAddReaction(slug, body.reactionKey ?? "", userId);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, alreadyReacted: result.alreadyReacted, reactionKey: result.reactionKey });
}
