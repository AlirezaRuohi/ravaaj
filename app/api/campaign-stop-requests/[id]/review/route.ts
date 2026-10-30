import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { createApprovalRequest } from "@/lib/admin/approval-service";
import { executeCampaignStopReview } from "@/lib/admin/campaign-sensitive-actions";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { campaignStopRequiredPermissions, campaignStopReviewSchema, normalizeCampaignStopFinancialDecision } from "@/lib/admin/campaign-stop-policy";

const MAX_BODY_BYTES = 16384;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "admin-sensitive-write", identifier: admin.adminId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const { id } = await params;
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const parsed = campaignStopReviewSchema.safeParse(bodyResult.value);
  if (!parsed.success) {
    return NextResponse.json({
      error: parsed.error.issues[0]?.message ?? "برای تأیید توقف، تصمیم مالی نهایی را مشخص کن.",
    }, { status: 400 });
  }

  const body = parsed.data;
  const refundDecision = normalizeCampaignStopFinancialDecision(body);
  if (!refundDecision) {
    return NextResponse.json({ error: "برای تأیید توقف، تصمیم مالی نهایی را مشخص کن." }, { status: 400 });
  }
  const requiredPermissions = campaignStopRequiredPermissions({ decision: body.decision, refundDecision });
  if (!hasEveryPermission(admin, requiredPermissions)) {
    return NextResponse.json({ error: "مجوز لازم برای این تصمیم مالی را نداری." }, { status: 403 });
  }

  if (isSuperAdmin(admin)) {
    const result = await executeCampaignStopReview({
      id,
      decision: body.decision,
      adminNote: body.adminNote ?? "",
      refundDecision,
      admin,
      context: {
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true, message: "تصمیم توقف مستقیماً توسط سوپر ادمین اجرا شد.", data: result });
  }

  const approval = await createApprovalRequest({
    actionKind: "campaign.stop_review",
    targetEntity: "campaignStopRequests",
    targetId: id,
    actionType: `campaign_stop_${body.decision}_${refundDecision}`,
    payload: {
      id,
      decision: body.decision,
      adminNote: body.adminNote ?? "",
      refundDecision,
    },
    requiredPermissions,
    requestedByAdminId: admin.adminId,
    requestedByEmail: admin.email,
    requestIp: getClientIp(request),
    requestUserAgent: request.headers.get("user-agent") ?? undefined,
    title: `تأیید دوم بررسی توقف همراهی ${id}`,
    riskLevel: body.decision === "approve" && refundDecision === "refund_all" ? "critical" : "high",
  });
  return NextResponse.json({ ok: true, pendingApproval: true, approvalId: approval.id, message: "تصمیم برای تأیید ادمین دوم ثبت شد." }, { status: 202 });
}
