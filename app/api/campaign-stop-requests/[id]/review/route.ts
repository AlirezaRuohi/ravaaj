import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission } from "@/lib/auth/admin-rbac";
import { createApprovalRequest } from "@/lib/admin/approval-service";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "admin-sensitive-write", identifier: admin.adminId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { decision?: string; adminNote?: string; refundDecision?: string };
  const decision = body.decision === "approve" ? "approve" : body.decision === "reject" ? "reject" : null;
  if (!decision) return NextResponse.json({ error: "تصمیم نامعتبر است." }, { status: 400 });
  const refundDecision = ["refund_all", "settle_collected"].includes(String(body.refundDecision)) ? String(body.refundDecision) : "review";
  const requiredPermissions = ["campaigns.manage_status"];
  if (decision === "approve" && refundDecision === "refund_all") requiredPermissions.push("payments.refund");
  if (decision === "approve" && refundDecision === "settle_collected") requiredPermissions.push("settlements.pay");
  if (!hasEveryPermission(admin, requiredPermissions)) return NextResponse.json({ error: "مجوز لازم برای این تصمیم مالی را نداری." }, { status: 403 });

  const approval = await createApprovalRequest({
    actionKind: "campaign.stop_review",
    targetEntity: "campaignStopRequests",
    targetId: id,
    actionType: `campaign_stop_${decision}`,
    payload: { id, decision, adminNote: String(body.adminNote ?? "").trim().slice(0, 1200), refundDecision },
    requiredPermissions,
    requestedByAdminId: admin.adminId,
    requestedByEmail: admin.email,
    requestIp: getClientIp(request),
    requestUserAgent: request.headers.get("user-agent") ?? undefined,
    title: `تأیید دوم بررسی توقف همراهی ${id}`,
    riskLevel: refundDecision === "refund_all" ? "critical" : "high",
  });
  return NextResponse.json({ ok: true, pendingApproval: true, approvalId: approval.id, message: "تصمیم برای تأیید ادمین دوم ثبت شد." }, { status: 202 });
}
