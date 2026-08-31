import { unstable_cache, revalidateTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";

export const WEEKLY_DISCOVERY_SETTINGS_ENTITY = "weeklyDiscoverySettings";
export const WEEKLY_DISCOVERY_SETTINGS_ID = "weekly-discovery";
export const DEFAULT_WEEKLY_DISCOVERY_DISPLAY_LIMIT = 10;
export const MIN_WEEKLY_DISCOVERY_DISPLAY_LIMIT = 1;
export const MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT = 60;

export type WeeklyDiscoverySettings = {
  id: string;
  displayLimit: number;
  updatedAt?: string;
  updatedBy?: string;
  note?: string;
};

function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function normalizeWeeklyDiscoveryDisplayLimit(value: unknown) {
  const raw = typeof value === "number" ? value : Number(toEnglishDigits(String(value ?? "")).replace(/[^\d.-]/g, ""));
  const rounded = Math.floor(Number.isFinite(raw) ? raw : DEFAULT_WEEKLY_DISCOVERY_DISPLAY_LIMIT);
  return Math.min(MAX_WEEKLY_DISCOVERY_DISPLAY_LIMIT, Math.max(MIN_WEEKLY_DISCOVERY_DISPLAY_LIMIT, rounded));
}

async function readWeeklyDiscoverySettings(): Promise<WeeklyDiscoverySettings> {
  const record = await prisma.adminRecord.findUnique({
    where: {
      entity_recordId: {
        entity: WEEKLY_DISCOVERY_SETTINGS_ENTITY,
        recordId: WEEKLY_DISCOVERY_SETTINGS_ID,
      },
    },
  }).catch(() => null);

  const data = (record?.data ?? {}) as Partial<WeeklyDiscoverySettings> & Record<string, unknown>;
  return {
    id: WEEKLY_DISCOVERY_SETTINGS_ID,
    displayLimit: normalizeWeeklyDiscoveryDisplayLimit(data.displayLimit),
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : record?.updatedAt?.toISOString(),
    updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : undefined,
    note: typeof data.note === "string" ? data.note : undefined,
  };
}

export const getWeeklyDiscoverySettings = unstable_cache(
  readWeeklyDiscoverySettings,
  ["weekly-discovery-settings-v2"],
  { revalidate: 300, tags: ["weekly-discovery-settings"] },
);

export async function saveWeeklyDiscoverySettings(
  input: { displayLimit: unknown; note?: unknown },
  ctx: { actorAdminId?: string; actorEmail?: string; ipAddress?: string; userAgent?: string },
) {
  const before = await readWeeklyDiscoverySettings();
  const displayLimit = normalizeWeeklyDiscoveryDisplayLimit(input.displayLimit);
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const now = new Date();
  const data: WeeklyDiscoverySettings = {
    id: WEEKLY_DISCOVERY_SETTINGS_ID,
    displayLimit,
    updatedAt: now.toISOString(),
    updatedBy: ctx.actorEmail ?? ctx.actorAdminId ?? "admin",
    ...(note ? { note } : {}),
  };

  await prisma.adminRecord.upsert({
    where: {
      entity_recordId: {
        entity: WEEKLY_DISCOVERY_SETTINGS_ENTITY,
        recordId: WEEKLY_DISCOVERY_SETTINGS_ID,
      },
    },
    create: {
      entity: WEEKLY_DISCOVERY_SETTINGS_ENTITY,
      recordId: WEEKLY_DISCOVERY_SETTINGS_ID,
      data,
      status: "active",
      riskLevel: "low",
    },
    update: {
      data,
      status: "active",
      riskLevel: "low",
    },
  });

  revalidateTag("weekly-discovery-settings", "max");

  await writeAdminAudit(ctx, {
    actionType: "weekly_discovery_settings_update",
    targetEntity: WEEKLY_DISCOVERY_SETTINGS_ENTITY,
    targetId: WEEKLY_DISCOVERY_SETTINGS_ID,
    before,
    after: data,
    reason: note || `تغییر تعداد نمایش جعبه کشف هفتگی به ${displayLimit}`,
  });

  return data;
}
