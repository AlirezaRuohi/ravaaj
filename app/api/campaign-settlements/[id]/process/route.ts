import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { createApprovalRequest } from "@/lib/admin/approval-service";
import { executeCampaignSettlementProcess } from "@/lib/admin/campaign-sensitive-actions";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

const MAX_BODY_BYTES = 8192;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "دسترسی ادمین لازم است." }, { status: 401 });
  if (!hasPermission(admin, "settlements.pay")) return NextResponse.json({ error: "مجوز پرداخت تسویه را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-sensitive-write", identifier: admin.adminId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const { id } = await params;
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { status?: string; reference?: string };
  const status = String(body.status);
  const reference = String(body.reference ?? "").trim().slice(0, 240);
  if (!["processing", "settled", "rejected"].includes(status)) return NextResponse.json({ error: "وضعیت تسویه نامعتبر است." }, { status: 400 });
  if (status === "settled" && reference.length < 4) return NextResponse.json({ error: "برای ثبت تسویه نهایی، شماره مرجع یا پیگیری لازم است." }, { status: 400 });

  if (isSuperAdmin(admin)) {
    const result = await executeCampaignSettlementProcess({
      id,
      status: status as "processing" | "settled" | "rejected",
      reference: reference || undefined,
      admin,
      context: {
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true, message: "تسویه مستقیماً توسط سوپر ادمین پردازش شد.", data: result });
  }

  const approval = await createApprovalRequest({
    actionKind: "campaign.settlement_process",
    targetEntity: "settlements",
    targetId: id,
    actionType: `settlement_${status}`,
    payload: { id, status, reference: reference || null },
    requiredPermissions: ["settlements.pay"],
    requestedByAdminId: admin.adminId,
    requestedByEmail: admin.email,
    requestIp: getClientIp(request),
    requestUserAgent: request.headers.get("user-agent") ?? undefined,
    title: `تأیید دوم تسویه ${id}`,
    riskLevel: "critical",
  });
  return NextResponse.json({ ok: true, pendingApproval: true, approvalId: approval.id, message: "درخواست تسویه برای تأیید ادمین دوم ثبت شد." }, { status: 202 });
}
