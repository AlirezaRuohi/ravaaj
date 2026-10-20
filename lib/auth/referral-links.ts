import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const ENTITY = "referralAliases";
const RESERVED = new Set(["ADMIN", "RAWAG", "SUPPORT", "HELP", "LOGIN", "SIGNUP", "REGISTER", "API", "SYSTEM", "SECURITY", "ROOT", "OFFICIAL", "REFERRAL", "INVITE", "PLUS", "GIFT", "WALLET", "PROMO"]);

export type ReferralTheme = "violet" | "blue" | "orange";
export type ReferralLink = {
  code: string;
  ownerUserId: string | null;
  kind: "standard" | "custom";
  title: string;
  description: string;
  theme: ReferralTheme;
  active: boolean;
  createdBy: "user" | "admin";
  createdAt: string;
};

export function normalizeInviteCode(value: unknown): string {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

export function validateInviteCode(value: unknown): string | null {
  const code = normalizeInviteCode(value);
  if (!/^[A-Z][A-Z0-9-]{3,15}$/.test(code) || code.endsWith("-") || code.includes("--")) {
    return "شناسه لینک باید ۴ تا ۱۶ نویسه انگلیسی باشد، با حرف شروع شود و فقط شامل حروف، اعداد و خط تیره باشد.";
  }
  if (RESERVED.has(code) || code.startsWith("RAWAG-") || code.startsWith("ADMIN-")) {
    return "این شناسه برای رواج رزرو شده است. شناسه دیگری انتخاب کن.";
  }
  return null;
}

export function validateInvitePresentation(input: { title?: unknown; description?: unknown; theme?: unknown }) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const theme = input.theme === "blue" || input.theme === "orange" ? input.theme : "violet";
  if (title.length > 65 || description.length > 220) return { ok: false as const, message: "عنوان حداکثر ۶۵ و توضیح حداکثر ۲۲۰ نویسه باشد." };
  if (input.theme !== undefined && !["violet", "blue", "orange"].includes(String(input.theme))) return { ok: false as const, message: "رنگ انتخاب‌شده معتبر نیست." };
  return { ok: true as const, title: title || "دعوت به رواج", description: description || "با این دعوت‌نامه وارد رواج شو؛ جایی برای کشف محصولات دیجیتال و فرصت‌های تازه.", theme };
}

function asLink(record: { recordId: string; data: Prisma.JsonValue; status: string | null; createdAt: Date }): ReferralLink {
  const data = record.data && typeof record.data === "object" && !Array.isArray(record.data) ? record.data as Record<string, unknown> : {};
  return {
    code: record.recordId,
    ownerUserId: typeof data.ownerUserId === "string" ? data.ownerUserId : null,
    kind: data.kind === "standard" ? "standard" : "custom",
    title: String(data.title || "دعوت به رواج"),
    description: String(data.description || ""),
    theme: data.theme === "blue" || data.theme === "orange" ? data.theme : "violet",
    active: record.status === "active",
    createdBy: data.createdBy === "admin" ? "admin" : "user",
    createdAt: record.createdAt.toISOString(),
  };
}

export async function listReferralLinks(ownerUserId: string): Promise<ReferralLink[]> {
  const rows = await prisma.adminRecord.findMany({
    where: { entity: ENTITY, status: { not: "deleted" }, data: { path: ["ownerUserId"], equals: ownerUserId } },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { recordId: true, data: true, status: true, createdAt: true },
  });
  return rows.map(asLink);
}

export async function listAdminReferralLinks() {
  const rows = await prisma.adminRecord.findMany({
    where: { entity: ENTITY, status: { not: "deleted" } },
    orderBy: { createdAt: "desc" },
    take: 150,
    select: { recordId: true, data: true, status: true, createdAt: true },
  });
  return rows.map(asLink);
}

export async function getReferralLink(code: string): Promise<ReferralLink | null> {
  const clean = normalizeInviteCode(code);
  if (!clean || clean.length > 16) return null;
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: ENTITY, recordId: clean } },
    select: { recordId: true, data: true, status: true, createdAt: true },
  });
  return row && row.status !== "deleted" ? asLink(row) : null;
}

export async function referralAliasExists(code: string) {
  return Boolean(await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: ENTITY, recordId: normalizeInviteCode(code) } },
    select: { id: true },
  }));
}

export async function createReferralLink(input: {
  code: unknown;
  ownerUserId: string | null;
  createdBy: "admin";
  createdById: string;
  kind?: "standard" | "custom";
  title?: unknown;
  description?: unknown;
  theme?: unknown;
}) {
  const error = validateInviteCode(input.code);
  if (error) return { ok: false as const, status: 400, message: error };
  const code = normalizeInviteCode(input.code);
  const kind = input.kind === "standard" ? "standard" : "custom";
  const presentation = validateInvitePresentation(input);
  if (!presentation.ok) return { ok: false as const, status: 400, message: presentation.message };
  if (input.ownerUserId) {
    const owner = await prisma.user.findUnique({ where: { id: input.ownerUserId }, select: { id: true } });
    if (!owner) return { ok: false as const, status: 404, message: "کاربر انتخاب‌شده پیدا نشد." };
  }
  const conflict = await prisma.user.findUnique({ where: { referralCode: code }, select: { id: true } });
  if (conflict || await referralAliasExists(code)) return { ok: false as const, status: 409, message: "این شناسه قبلاً استفاده شده است." };
  const previouslyDeleted = await prisma.adminAuditLog.findFirst({
    where: { targetEntity: ENTITY, targetId: code, actionType: "referral_link_delete" },
    select: { id: true },
  });
  if (previouslyDeleted) return { ok: false as const, status: 409, message: "شناسه حذف‌شده برای جلوگیری از انتساب اشتباه دوباره قابل استفاده نیست." };
  try {
    const record = await prisma.adminRecord.create({
      data: {
        entity: ENTITY,
        recordId: code,
        status: "active",
        data: {
          ownerUserId: input.ownerUserId,
          kind,
          title: presentation.title,
          description: presentation.description,
          theme: presentation.theme,
          createdBy: input.createdBy,
          createdById: input.createdById,
        } as Prisma.InputJsonValue,
      },
      select: { recordId: true, data: true, status: true, createdAt: true },
    });
    return { ok: true as const, link: asLink(record) };
  } catch (cause) {
    if (cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === "P2002") {
      return { ok: false as const, status: 409, message: "این شناسه قبلاً ثبت شده است." };
    }
    throw cause;
  }
}

export async function updateReferralLink(input: {
  code: string;
  actorUserId?: string;
  actorIsAdmin: true;
  active?: boolean;
  title?: unknown;
  description?: unknown;
  theme?: unknown;
}) {
  const current = await getReferralLink(input.code);
  if (!current) return { ok: false as const, status: 404, message: "لینک دعوت پیدا نشد." };
  const presentation = validateInvitePresentation({
    title: input.title === undefined ? current.title : input.title,
    description: input.description === undefined ? current.description : input.description,
    theme: input.theme === undefined ? current.theme : input.theme,
  });
  if (!presentation.ok) return { ok: false as const, status: 400, message: presentation.message };
  const active = input.active === undefined ? current.active : input.active;
  const updated = await prisma.adminRecord.update({
    where: { entity_recordId: { entity: ENTITY, recordId: current.code } },
    data: {
      status: active ? "active" : "inactive",
      data: {
        ownerUserId: current.ownerUserId,
        kind: current.kind,
        title: presentation.title,
        description: presentation.description,
        theme: presentation.theme,
        createdBy: current.createdBy,
        updatedBy: input.actorUserId ?? "admin",
      } as Prisma.InputJsonValue,
    },
    select: { recordId: true, data: true, status: true, createdAt: true },
  });
  return { ok: true as const, link: asLink(updated) };
}

export async function deleteReferralLink(code: string) {
  const clean = normalizeInviteCode(code);
  const existing = await getReferralLink(clean);
  if (!existing) return { ok: false as const, status: 404, message: "لینک اختصاصی پیدا نشد یا قبلاً حذف شده است." };
  await prisma.$transaction(async (tx) => {
    await tx.referralLinkVisit.deleteMany({ where: { code: clean } });
    await tx.referralLinkSignup.deleteMany({ where: { code: clean } });
    await tx.adminRecord.delete({ where: { entity_recordId: { entity: ENTITY, recordId: clean } } });
  });
  return { ok: true as const, link: existing };
}

export async function resolveReferralOwner(code: string): Promise<string | null> {
  const clean = normalizeInviteCode(code);
  if (!clean || clean.length > 16) return null;
  const native = await prisma.user.findUnique({ where: { referralCode: clean }, select: { id: true } });
  if (native) return native.id;
  const alias = await getReferralLink(clean);
  return alias?.active ? alias.ownerUserId : null;
}
