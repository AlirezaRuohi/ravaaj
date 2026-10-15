import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { discoverV2Enabled } from "@/lib/revenue/plus-v2-discover";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});
const auth = async () => {
  const session = await getAdminSession();
  return session && hasPermission(session, "settings.manage") ? session : null;
};
export async function GET() {
  const session = await auth();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  if (!discoverV2Enabled()) return json({ ok: true, enabled: false, offers: [], selections: [] });
  try {
    const [offers, selections, priorityTickets] = await Promise.all([
      prisma.plusV2PartnerOffer.findMany({ where: { status: { in: ["pending", "approved", "paused"] } },
        orderBy: [{ createdAt: "desc" }], take: 100,
        select: { id: true, productId: true, workspaceId: true, title: true, terms: true,
          capacity: true, used: true, status: true, startsAt: true, endsAt: true,
          createdByUserId: true, approvedAt: true, redemptionUrl: true } }),
      prisma.plusV2SelectionRequest.findMany({ where: { status: { in: ["pending", "in_review"] } },
        orderBy: { createdAt: "asc" }, take: 100,
        select: { id: true, userId: true, brief: true, category: true, budgetMax: true,
          status: true, windowStart: true, windowEnd: true, createdAt: true } }),
      prisma.supportTicket.findMany({ where: { priorityTier: "plus", status: { in: ["open", "answered"] } },
        orderBy: { createdAt: "asc" }, take: 100,
        select: { id: true, userId: true, subject: true, status: true, createdAt: true } }),
    ]);
    return json({ ok: true, enabled: true, offers, selections, priorityTickets });
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "MIGRATION_PENDING" }, 503);
    throw error;
  }
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const session = await auth();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  if (!discoverV2Enabled()) return json({ ok: false, code: "PHASE3_DISABLED" }, 409);
  const limit = await consumeRateLimit({ namespace: "admin-plus-v2-discover", identifier: session.adminId,
    limit: 60, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 10000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("invalid");
    body = value as Record<string, unknown>;
  } catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  const context = { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined };
  try {
    if (body.action === "offer") {
      const id = typeof body.id === "string" ? body.id : "";
      const status = body.status;
      if (!id || !["approved", "rejected", "paused"].includes(String(status)))
        return json({ ok: false, code: "INVALID_ACTION" }, 400);
      const result = await prisma.$transaction(async (tx) => {
        const offer = await tx.plusV2PartnerOffer.findUnique({ where: { id } });
        if (!offer) return null;
        if (offer.status !== "pending" && offer.status !== "approved" && offer.status !== "paused") return null;
        if (status === "approved") {
          const product = await tx.product.findUnique({ where: { id: offer.productId },
            select: { status: true, ownerWorkspaceId: true } });
          if (!product || product.status !== "published" || product.ownerWorkspaceId !== offer.workspaceId)
            throw new Error("PRODUCT_UNAVAILABLE");
          if (offer.endsAt <= new Date()) throw new Error("OFFER_EXPIRED");
        }
        const updated = await tx.plusV2PartnerOffer.update({ where: { id },
          data: { status: status as string,
            ...(status === "approved" ? { approvedByAdminId: session.adminId, approvedAt: new Date() } : {}) } });
        await appendAdminAudit(tx, context, { actionType: "plus_v2_partner_offer_review",
          targetEntity: "plus_v2_partner_offers", targetId: id,
          before: { status: offer.status }, after: { status: updated.status } });
        return { id: updated.id, status: updated.status };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return result ? json({ ok: true, result }) : json({ ok: false, code: "NOT_FOUND" }, 404);
    }
    if (body.action === "selection") {
      const id = typeof body.id === "string" ? body.id : "";
      const reply = typeof body.reply === "string" ? body.reply.trim() : "";
      if (!id || !reply || reply.length > 4000) return json({ ok: false, code: "INVALID_REPLY" }, 400);
      const result = await prisma.$transaction(async (tx) => {
        const requestRow = await tx.plusV2SelectionRequest.findUnique({ where: { id } });
        if (!requestRow || !["pending", "in_review"].includes(requestRow.status)) return null;
        const updated = await tx.plusV2SelectionRequest.update({ where: { id }, data: {
          staffReply: reply, status: "answered", resolvedAt: new Date(),
        } });
        await appendAdminAudit(tx, context, { actionType: "plus_v2_selection_reply",
          targetEntity: "plus_v2_selection_requests", targetId: id,
          before: { status: requestRow.status }, after: { status: updated.status } });
        return { id: updated.id, status: updated.status };
      });
      return result ? json({ ok: true, result }) : json({ ok: false, code: "NOT_FOUND" }, 404);
    }
    return json({ ok: false, code: "INVALID_ACTION" }, 400);
  } catch (error) {
    if (error instanceof Error && ["PRODUCT_UNAVAILABLE", "OFFER_EXPIRED"].includes(error.message))
      return json({ ok: false, code: error.message }, 409);
    if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "MIGRATION_PENDING" }, 503);
    console.error("[admin-plus-v2-discover] failed", error);
    return json({ ok: false, code: "INTERNAL_ERROR" }, 500);
  }
}
