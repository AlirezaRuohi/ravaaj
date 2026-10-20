import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { validatePhone } from "@/lib/auth/phone";
import { ensurePersonalWorkspaceForUser } from "@/lib/workspaces/service";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { markManagedMediaAttachedFromValue } from "@/lib/admin/media-management";

type AdminActor = { actorAdminId?: string; actorEmail?: string; ipAddress?: string; userAgent?: string };
export type ProvisionalOwnerInput = {
  name?: unknown;
  displayName?: unknown;
  phone?: unknown;
  email?: unknown;
  avatarUrl?: unknown;
  city?: unknown;
  bio?: unknown;
};

const stringValue = (value: unknown) => typeof value === "string" ? value.trim() : "";
const requestKeyPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateProvisionalOwner(input: ProvisionalOwnerInput) {
  const name = stringValue(input.name) || stringValue(input.displayName);
  if (!name || name.length > 160) throw new Error("نام صاحب محصول باید بین ۱ تا ۱۶۰ کاراکتر باشد.");
  const rawPhone = stringValue(input.phone);
  const phoneValidation = rawPhone ? validatePhone(rawPhone) : null;
  if (phoneValidation && !phoneValidation.ok) throw new Error(phoneValidation.message);
  const email = stringValue(input.email).toLowerCase();
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Error("ایمیل معتبر نیست.");
  const avatar = stringValue(input.avatarUrl);
  if (avatar && avatar.length > 2000) throw new Error("نشانی تصویر بیش از حد طولانی است.");
  return {
    name,
    displayName: stringValue(input.displayName) || name,
    phone: phoneValidation?.ok ? phoneValidation.phone : null,
    email: email || null,
    avatar: avatar || null,
    city: stringValue(input.city).slice(0, 120) || null,
    bio: stringValue(input.bio).slice(0, 1000) || null,
  };
}

export async function isUnclaimedProvisionalUser(userId: string): Promise<boolean> {
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: "userAdminProfiles", recordId: userId } },
    select: { data: true },
  });
  const data = row?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const profile = data as Record<string, unknown>;
  return profile.provisionedByAdmin === true && profile.claimStatus !== "handed_over";
}

export async function createProvisionalOwnerInTransaction(
  tx: Prisma.TransactionClient,
  input: ProvisionalOwnerInput,
  actor: AdminActor,
) {
  const data = validateProvisionalOwner(input);
  const user = await tx.user.create({
    data: {
      name: data.name,
      phone: data.phone,
      email: data.email,
      avatar: data.avatar,
      city: data.city,
      bio: data.bio,
      status: "active",
      profileCompleted: false,
      role: "explorer",
    },
    select: { id: true, createdAt: true },
  });
  const workspace = await ensurePersonalWorkspaceForUser(user.id, tx);
  await tx.userPublicProfile.create({
    data: {
      userId: user.id,
      displayName: data.displayName,
      avatarRef: data.avatar,
      bio: data.bio,
      followAccountIdentity: false,
      visibility: "private",
    },
  });
  const profile = {
    id: user.id,
    name: data.name,
    title: data.name,
    displayName: data.displayName,
    phone: data.phone,
    email: data.email,
    avatarUrl: data.avatar,
    city: data.city ?? "",
    bio: data.bio ?? "",
    status: "active",
    riskLevel: "low",
    verified: false,
    profileCompleted: false,
    phoneVerified: false,
    emailVerified: false,
    adminManaged: true,
    adminOnly: false,
    realUser: false,
    provisionedByAdmin: true,
    claimStatus: "unclaimed",
    createdByAdminId: actor.actorAdminId ?? null,
    source: "admin_provisioned",
    createdAt: user.createdAt.toISOString(),
    joinedAt: user.createdAt.toISOString(),
  };
  await tx.adminRecord.create({
    data: { entity: "userAdminProfiles", recordId: user.id, status: "active", riskLevel: "low", data: profile },
  });
  return { userId: user.id, workspaceId: workspace.id, profile };
}

export async function createAdminProvisionalUser(
  input: ProvisionalOwnerInput & { requestKey?: unknown },
  actor: AdminActor,
) {
  const requestKey = stringValue(input.requestKey);
  if (requestKey && !requestKeyPattern.test(requestKey)) {
    return { ok: false as const, status: 400, error: "شناسه درخواست معتبر نیست." };
  }
  try {
    validateProvisionalOwner(input);
    const keyWhere = requestKey
      ? { entity_recordId: { entity: "adminProvisionalUserRequests", recordId: requestKey } }
      : null;
    const readPrevious = async () => {
      if (!keyWhere) return null;
      const entry = await prisma.adminRecord.findUnique({ where: keyWhere });
      const value = entry?.data;
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      const id = stringValue((value as Record<string, unknown>).userId);
      return id
        ? prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "userAdminProfiles", recordId: id } } })
        : null;
    };
    const previous = await readPrevious();
    if (previous) return { ok: true as const, status: 200, message: "پروفایل قبلاً ثبت شده است.", data: previous.data && typeof previous.data === "object" && !Array.isArray(previous.data) ? previous.data as Record<string, unknown> : {} };
    const result = await prisma.$transaction(async (tx) => {
      const created = await createProvisionalOwnerInTransaction(tx, input, actor);
      if (requestKey) {
        await tx.adminRecord.create({
          data: { entity: "adminProvisionalUserRequests", recordId: requestKey, status: "completed", data: { userId: created.userId } },
        });
      }
      return created;
    });
    await markManagedMediaAttachedFromValue(result.profile.avatarUrl).catch((error) => console.error("[admin:avatar-attachment]", error));
    await writeAdminAudit(actor, {
      actionType: "user_provisional_create",
      targetEntity: "users",
      targetId: result.userId,
      after: { userId: result.userId, workspaceId: result.workspaceId, claimStatus: "unclaimed" },
      reason: "ثبت پروفایل بدون دسترسی ورود توسط ادمین",
    });
    return { ok: true as const, status: 201, message: "پروفایل بدون اطلاعات تماس ثبت شد.", data: result.profile };
  } catch (error) {
    if (requestKey && typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const entry = await prisma.adminRecord.findUnique({
        where: { entity_recordId: { entity: "adminProvisionalUserRequests", recordId: requestKey } },
      });
      const value = entry?.data;
      const id = value && typeof value === "object" && !Array.isArray(value)
        ? stringValue((value as Record<string, unknown>).userId) : "";
      if (id) {
        const profile = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "userAdminProfiles", recordId: id } } });
        if (profile) return { ok: true as const, status: 200, message: "پروفایل قبلاً ثبت شده است.", data: profile.data && typeof profile.data === "object" && !Array.isArray(profile.data) ? profile.data as Record<string, unknown> : {} };
      }
    }
    const message = error instanceof Error ? error.message : "خطای ثبت پروفایل";
    const conflict = typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
    return { ok: false as const, status: conflict ? 409 : 400, error: conflict ? "شماره یا ایمیل قبلاً ثبت شده است." : message };
  }
}
