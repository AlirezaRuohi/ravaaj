import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbGetTicketThread } from "@/lib/data/support";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const result = await dbGetTicketThread(userId, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ticket: result.ticket, messages: result.messages });
}
