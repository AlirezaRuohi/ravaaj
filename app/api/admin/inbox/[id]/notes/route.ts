import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store", ...init?.headers } });
}

/** Creates a private internal note. Notes are never sent to the message sender. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return json({ error: "درخواست نامعتبر است." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, ["inbox.manage", "tickets.manage"])) {
    return json({ error: "ثبت یادداشت برای نقش تو مجاز نیست." }, { status: 403 });
  }

  const { id } = await params;
  if (!ID_PATTERN.test(id)) return json({ error: "شناسه پیام معتبر نیست." }, { status: 400 });

  const limited = await consumeRateLimit({
    namespace: "admin-inbox-note",
    identifier: session.adminId,
    limit: 60,
    windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const parsed = await readBoundedJsonObject(request, 8 * 1024);
  if (!parsed.ok) return json({ error: parsed.message }, { status: parsed.status });
  const body = typeof parsed.value.body === "string" ? parsed.value.body.trim() : "";
  if (!isValidTextInput(body, { min: 2, max: 2000, multiline: true })) {
    return json({ error: "متن یادداشت باید بین ۲ تا ۲۰۰۰ کاراکتر باشد." }, { status: 400 });
  }

  try {
    const note = await prisma.$transaction(async (tx) => {
      const target = await tx.contactMessage.findUnique({ where: { id }, select: { id: true } });
      if (!target) return null;
      const created = await tx.contactMessageNote.create({
        data: {
          messageId: id,
          body,
          authorAdminId: session.adminId,
          authorEmail: session.email,
        },
        select: { id: true, body: true, authorEmail: true, createdAt: true },
      });
      await appendAdminAudit(
        tx,
        { actorAdminId: session.adminId, actorEmail: session.email },
        {
          actionType: "contact_message.note.create",
          targetEntity: "contact_messages",
          targetId: id,
          after: { noteId: created.id },
        },
      );
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    if (!note) return json({ error: "پیامی با این شناسه پیدا نشد." }, { status: 404 });
    return json({ note: { ...note, createdAt: note.createdAt.toISOString() }, message: "یادداشت داخلی ثبت شد." });
  } catch (error) {
    console.error("[admin-inbox] note failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "ثبت یادداشت داخلی ناموفق بود." }, { status: 500 });
  }
}
