import { NextResponse } from "next/server";
import { dbListUserDiscussions, dbListUserLikedDiscussions, dbListUserReplies } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ discussions: [], liked: [], replies: [], loggedIn: false });
  const [discussions, liked, replies] = await Promise.all([
    dbListUserDiscussions(userId),
    dbListUserLikedDiscussions(userId),
    dbListUserReplies(userId),
  ]);
  return NextResponse.json({ discussions, liked, replies, loggedIn: true });
}
