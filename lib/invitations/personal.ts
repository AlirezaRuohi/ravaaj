import { randomBytes } from "node:crypto";
import type { AdminRecord } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const PERSONAL_INVITATION_ENTITY = "personalInvitations";
export const PERSONAL_INVITATION_TOKEN_RE = /^[a-f0-9]{36}$/;

export type PersonalInvitationData = {
  recipientName: string;
  productName: string;
  productUrl: string;
};

export type PersonalInvitation = PersonalInvitationData & {
  token: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

function cleanText(input: unknown, maxLength: number): string {
  if (typeof input !== "string") return "";
  return input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength + 1);
}

export function parsePersonalInvitationInput(value: Record<string, unknown>):
  | { ok: true; data: PersonalInvitationData }
  | { ok: false; message: string } {
  const recipientName = cleanText(value.recipientName, 90);
  const productName = cleanText(value.productName, 140);
  const productUrlRaw = cleanText(value.productUrl, 500);

  if (recipientName.length < 2 || recipientName.length > 90) {
    return { ok: false, message: "نام مخاطب باید بین ۲ تا ۹۰ نویسه باشد." };
  }
  if (productName.length < 2 || productName.length > 140) {
    return { ok: false, message: "نام محصول باید بین ۲ تا ۱۴۰ نویسه باشد." };
  }
  if (productUrlRaw.length > 500) {
    return { ok: false, message: "آدرس محصول بیش از حد طولانی است." };
  }
  let parsed: URL;
  try {
    parsed = new URL(productUrlRaw);
  } catch {
    return { ok: false, message: "لینک کامل محصول را با https:// وارد کن." };
  }
  if (parsed.protocol !== "https:" || !parsed.hostname.includes(".") || parsed.username || parsed.password || /\s/.test(productUrlRaw)) {
    return { ok: false, message: "آدرس محصول باید یک لینک معتبر HTTPS عمومی باشد." };
  }
  return { ok: true, data: { recipientName, productName, productUrl: parsed.toString() } };
}

export function newPersonalInvitationToken() {
  return randomBytes(18).toString("hex");
}

export function publicPersonalInvitation(record: AdminRecord): PersonalInvitation | null {
  const data = record.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const details = parsePersonalInvitationInput(data as Record<string, unknown>);
  if (!details.ok) return null;
  return {
    ...details.data,
    token: record.recordId,
    active: record.status === "active",
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export async function getPublicPersonalInvitation(token: string) {
  if (!PERSONAL_INVITATION_TOKEN_RE.test(token)) return null;
  const record = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: PERSONAL_INVITATION_ENTITY, recordId: token } },
  });
  if (!record || record.status !== "active") return null;
  return publicPersonalInvitation(record);
}
