import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED } from "@/lib/notifications/catalog";
import {
  ADMIN_NOTIFICATION_PERMISSIONS,
  adminCanReceiveNotification,
} from "@/lib/notifications/business-events";

export const PHASE2_ADMIN_RECIPIENT_EVENTS = [
  { type: "admin.user.registered", label: "ثبت‌نام کاربر جدید" },
  { type: "admin.content.product.submitted", label: "محصول جدید برای بررسی" },
  { type: ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED, label: "اجازهٔ مالک برای انتشار پیش‌نویس محصول" },
  { type: "admin.content.need.submitted", label: "نیاز جدید برای بررسی" },
  { type: "admin.content.campaign.submitted", label: "همراهی جدید برای بررسی" },
  { type: "admin.content.product.edited", label: "ویرایش محصول برای بررسی" },
  { type: "admin.content.need.edited", label: "ویرایش نیاز برای بررسی" },
  { type: "admin.content.campaign.edited", label: "ویرایش همراهی برای بررسی" },
  { type: "admin.support.needs_attention", label: "پشتیبانی نیازمند رسیدگی" },
  { type: "admin.finance.review_required", label: "عملیات مالی نیازمند بررسی" },
  { type: "admin.delivery.degraded", label: "اختلال پایدار ارسال اعلان" },
] as const;

export type Phase2AdminRecipientEventType = (typeof PHASE2_ADMIN_RECIPIENT_EVENTS)[number]["type"];

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function selectedIds(value: unknown) {
  const ids = object(value).adminRecipientIds;
  return Array.isArray(ids)
    ? Array.from(new Set(ids.filter((id): id is string => typeof id === "string" && Boolean(id.trim())).map((id) => id.trim())))
    : [];
}

function isPhase2Event(value: string): value is Phase2AdminRecipientEventType {
  return PHASE2_ADMIN_RECIPIENT_EVENTS.some((item) => item.type === value);
}

export async function getPhase2AdminRecipientSettings() {
  const [admins, policies] = await Promise.all([
    prisma.adminUser.findMany({
      where: { status: "active" },
      select: { id: true, name: true, email: true, role: true, permissions: true },
      orderBy: [{ name: "asc" }, { email: "asc" }],
    }),
    prisma.notificationPolicy.findMany({
      where: { key: { in: PHASE2_ADMIN_RECIPIENT_EVENTS.map((item) => `admin-recipients:${item.type}`) } },
      select: { key: true, settings: true },
    }),
  ]);
  const policyByKey = new Map(policies.map((policy) => [policy.key, policy]));
  return {
    admins: admins.map((admin) => ({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      eligibleEventTypes: PHASE2_ADMIN_RECIPIENT_EVENTS
        .filter((event) => adminCanReceiveNotification(admin, event.type))
        .map((event) => event.type),
    })),
    events: PHASE2_ADMIN_RECIPIENT_EVENTS.map((event) => {
      const policy = policyByKey.get(`admin-recipients:${event.type}`);
      const defaults = admins
        .filter((admin) => isSuperAdmin(admin) && adminCanReceiveNotification(admin, event.type))
        .map((admin) => admin.id);
      return {
        ...event,
        requiredPermission: ADMIN_NOTIFICATION_PERMISSIONS[event.type] ?? null,
        selectedAdminIds: policy ? selectedIds(policy.settings) : defaults,
        inheritedDefault: !policy,
      };
    }),
  };
}

export async function savePhase2AdminRecipients(input: {
  eventType: string;
  adminIds: string[];
  updatedByAdminId: string;
}) {
  if (!isPhase2Event(input.eventType)) {
    const error = new Error("notification_recipient_event_not_allowed");
    (error as Error & { code?: string }).code = "INVALID_EVENT";
    throw error;
  }
  const adminIds = Array.from(new Set(input.adminIds.map((id) => id.trim()).filter(Boolean)));
  const admins = adminIds.length
    ? await prisma.adminUser.findMany({
        where: { id: { in: adminIds }, status: "active" },
        select: { id: true, role: true, permissions: true },
      })
    : [];
  if (admins.length !== adminIds.length || admins.some((admin) => !adminCanReceiveNotification(admin, input.eventType))) {
    const error = new Error("notification_recipient_admin_not_eligible");
    (error as Error & { code?: string }).code = "INELIGIBLE_ADMIN";
    throw error;
  }
  const settings = { adminRecipientIds: adminIds } as Prisma.InputJsonValue;
  await prisma.notificationPolicy.upsert({
    where: { key: `admin-recipients:${input.eventType}` },
    create: {
      key: `admin-recipients:${input.eventType}`,
      eventType: `admin-recipients:${input.eventType}`,
      channel: "control",
      enabled: true,
      defaultEnabled: false,
      settings,
      updatedByAdminId: input.updatedByAdminId,
    },
    update: { settings, updatedByAdminId: input.updatedByAdminId, enabled: true },
  });
  return getPhase2AdminRecipientSettings();
}
