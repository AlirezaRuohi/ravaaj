import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbGetTicketThread } from "@/lib/data/support";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { downloadTicketAttachment } from "@/lib/support/attachments";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getSessionUserId();
  const attachment = new URL(req.url).searchParams.get("attachment");
  if (attachment !== null) {
    if (!/^[a-z0-9-]{1,128}$/i.test(id) || !/^[a-z0-9-]{1,128}$/i.test(attachment)) return new Response(null, { status: 404 });
    const ticket = await prisma.supportTicket.findFirst({ where: { id, status: { not: "removed" } }, select: { userId: true } });
    if (!ticket) return new Response(null, { status: 404 });
    if (!userId || ticket.userId !== userId) {
      const admin = await getAdminSession();
      if (!hasPermission(admin, "tickets.manage")) return new Response(null, { status: 404 });
    }
    if (attachment !== `${id}-init`) {
      const message = await prisma.supportMessage.findFirst({ where: { id: attachment, ticketId: id }, select: { id: true } });
      if (!message) return new Response(null, { status: 404 });
    }
    return downloadTicketAttachment(id, attachment);
  }
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const result = await dbGetTicketThread(userId, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ticket: result.ticket, messages: result.messages });
}
