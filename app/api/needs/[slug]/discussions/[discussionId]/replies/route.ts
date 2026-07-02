import { NextResponse } from "next/server";
import { dbAddReply } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// پاسخ به گفت‌وگوی یک نیاز (مثلاً سازندهٔ نیاز از داشبورد پاسخ می‌دهد).
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string; discussionId: string }> },
) {
  const { slug, discussionId } = await params;
  const body = (await request.json().catch(() => ({}))) as { text?: string; user?: string; role?: string };
  const userId = (await getSessionUserId()) ?? undefined;

  const result = await dbAddReply(slug, discussionId, { ...body, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ reply: result.data }, { status: 201 });
}
