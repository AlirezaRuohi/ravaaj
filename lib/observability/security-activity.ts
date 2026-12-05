import { after } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { logServerWarning } from "@/lib/observability/safe-log";
import { ACTIVITY_RETENTION_DAYS, securityRequestContext } from "./security-policy";

// Dedicated entities, intentionally outside the generic admin-record API.
export const SECURITY_ACTIVITY_ENTITY = "securityActivity";
export const VOTE_BURST_ENTITY = "productVoteBurst";

export const activityLabels = {
  signup: "ثبت‌نام",
  otp_login: "ورود با کد",
  password_login: "ورود با رمز",
  otp_rejected: "رد تأیید کد",
  password_rejected: "رد ورود با رمز",
  contact_submitted: "ارسال پیام تماس",
  ticket_submitted: "ثبت تیکت",
  product_submitted: "ارسال محصول",
  need_submitted: "ارسال نیاز",
  campaign_submitted: "ارسال همراهی",
  service_requested: "ثبت درخواست خدمت",
} as const;

type ActivityKind = keyof typeof activityLabels;

export function scheduleMonitoringTask(event: string, task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    // A missing request scheduler must never turn a committed action into a failed response.
    logServerWarning("[security:monitoring] scheduler unavailable", { event });
  }
}

export function scheduleSecurityActivity(
  request: Request,
  kind: ActivityKind,
  options: { userId?: string; target?: string; status: number },
) {
  const { requestId, ipAddress } = securityRequestContext(request, Boolean(process.env.RAILWAY_ENVIRONMENT_ID));
  const { userId, target, status } = options;
  const occurredAt = new Date();
  const { method } = request;
  const path = new URL(request.url).pathname;
  scheduleMonitoringTask(kind, async () => {
    try {
      await prisma.adminRecord.create({
        data: {
          entity: SECURITY_ACTIVITY_ENTITY,
          recordId: requestId,
          status: kind,
          createdAt: occurredAt,
          data: {
            method,
            path,
            userId: userId ?? null,
            target: target ?? null,
            status,
            ipAddress,
          },
        },
      });
    } catch {
      logServerWarning("[security:activity] write failed", { kind, requestId });
    }
  });
}

export function secureActivityCutoff(now = new Date()) {
  return new Date(now.getTime() - ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export async function pruneSecurityActivity(now: Date) {
  // Limit the work of one maintenance cycle even after an outage.
  return prisma.$executeRaw`
    DELETE FROM "admin_records"
    WHERE id IN (
      SELECT id FROM "admin_records"
      WHERE entity = ${SECURITY_ACTIVITY_ENTITY} AND "updatedAt" < ${secureActivityCutoff(now)}
      ORDER BY "updatedAt" LIMIT 5000
    )
  `;
}
