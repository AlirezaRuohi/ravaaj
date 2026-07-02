import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbAddSupportMessage } from "@/lib/data/support";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { body?: string };
  const result = await dbAddSupportMessage(userId, id, body.body ?? "");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ message: result.message, reopened: result.reopened });
}
