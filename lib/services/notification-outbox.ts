import { sendContactNotification } from "@/lib/communications/email";
import { prisma } from "@/lib/db/prisma";

export const SERVICE_NOTIFICATION_JOB = "service.request-email";

type ServiceEmailFields = {
  id: string;
  name: string;
  contact: string;
  serviceName: string;
  subcategory: string | null;
  description: string;
  preferredStartsAt: Date | null;
  attachmentPath: string | null;
};

export function serviceNotificationOutboxEnabled() {
  return process.env.SERVICE_NOTIFICATION_OUTBOX_ENABLED === "true";
}

export function sendServiceNotification(record: ServiceEmailFields, timeoutMs?: number) {
  const preferred = record.preferredStartsAt
    ? new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", dateStyle: "full", timeStyle: "short" }).format(record.preferredStartsAt)
    : "بدون زمان مشخص";
  return sendContactNotification({
    trackingId: record.id,
    name: record.name,
    contact: record.contact,
    subject: "درخواست خدمات رواج",
    message: "دسته: " + record.serviceName + "\nزیرگروه: " + (record.subcategory || "—") +
      "\nشرح درخواست: " + record.description + "\nزمان انتخابی: " + preferred +
      (record.attachmentPath ? "\nپیوست: /api/admin/services/files/" + record.id : ""),
    idempotencyKey: `ravaaj-service/${record.id}`,
    timeoutMs,
  });
}

export async function dispatchServiceNotification(requestId: string, deadlineAt: number) {
  const record = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    select: { id: true, name: true, contact: true, serviceName: true, subcategory: true, description: true, preferredStartsAt: true, attachmentPath: true },
  });
  if (!record) return { sent: false, reason: "request-removed" };
  const timeRemaining = deadlineAt - Date.now();
  if (timeRemaining < 500) throw new Error("Insufficient time budget for service notification");
  const result = await sendServiceNotification(record, timeRemaining);
  if (!result.sent) throw new Error("Service notification email provider is not configured");
  return { sent: true };
}
