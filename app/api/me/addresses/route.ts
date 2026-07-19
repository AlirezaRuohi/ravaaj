import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { citiesForProvince, formatIranLocation } from "@/lib/iran-locations";

export const dynamic = "force-dynamic";

const MAX_SAVED_ADDRESSES = 12;

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  return NextResponse.json(data, { ...init, headers });
}

function validOwnedAddressInput(row: { province: string; city: string; address: string; postalCode: string }) {
  return Boolean(
    row.province
    && citiesForProvince(row.province).includes(row.city as never)
    && row.address.trim().length >= 10
    && /^\d{10}$/.test(row.postalCode),
  );
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const rows = await prisma.userAddress.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
    take: MAX_SAVED_ADDRESSES,
  });
  return privateJson({ ok: true, maxAddresses: MAX_SAVED_ADDRESSES, data: rows });
}

export async function PATCH(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("saved-address-update", userId, { limit: 30 });
  if (limited) return limited;
  const body = await request.json().catch(() => ({})) as { id?: string; isDefault?: boolean; label?: string };
  const id = String(body.id ?? "").trim();
  if (!id) return privateJson({ ok: false, message: "شناسه آدرس معتبر نیست." }, { status: 400 });
  const label = body.label === undefined ? undefined : String(body.label).trim().slice(0, 80) || "آدرس ارسال";

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user-addresses:${userId}`}))`;
    const current = await tx.userAddress.findFirst({ where: { id, userId } });
    if (!current) return null;
    if (body.isDefault === true) {
      if (!validOwnedAddressInput(current)) throw new Error("INVALID_ADDRESS");
      await tx.userAddress.updateMany({ where: { userId, isDefault: true, NOT: { id } }, data: { isDefault: false } });
    }
    const updated = await tx.userAddress.update({
      where: { id },
      data: {
        ...(label !== undefined ? { label } : {}),
        ...(body.isDefault === true ? { isDefault: true } : {}),
      },
    });
    if (body.isDefault === true) {
      await tx.user.update({
        where: { id: userId },
        data: {
          city: formatIranLocation(updated.province, updated.city),
          address: updated.address,
          postalCode: updated.postalCode,
        },
      });
    }
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }).catch((error) => {
    if (error instanceof Error && error.message === "INVALID_ADDRESS") return "invalid" as const;
    throw error;
  });
  if (result === "invalid") return privateJson({ ok: false, message: "استان، شهر، نشانی یا کد پستی این آدرس معتبر نیست." }, { status: 400 });
  if (!result) return privateJson({ ok: false, message: "آدرس پیدا نشد." }, { status: 404 });
  return privateJson({ ok: true, data: result, message: body.isDefault ? "آدرس پیش‌فرض تغییر کرد." : "آدرس به‌روزرسانی شد." });
}

export async function DELETE(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("saved-address-delete", userId, { limit: 20 });
  if (limited) return limited;
  const url = new URL(request.url);
  const id = String(url.searchParams.get("id") ?? "").trim();
  if (!id) return privateJson({ ok: false, message: "شناسه آدرس معتبر نیست." }, { status: 400 });

  const deleted = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user-addresses:${userId}`}))`;
    const current = await tx.userAddress.findFirst({ where: { id, userId } });
    if (!current) return null;
    await tx.userAddress.delete({ where: { id } });
    if (current.isDefault) {
      const replacement = await tx.userAddress.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
      if (replacement) {
        await tx.userAddress.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
        await tx.userAddress.update({ where: { id: replacement.id }, data: { isDefault: true } });
        await tx.user.update({
          where: { id: userId },
          data: {
            city: formatIranLocation(replacement.province, replacement.city),
            address: replacement.address,
            postalCode: replacement.postalCode,
          },
        });
      } else {
        await tx.user.update({ where: { id: userId }, data: { city: null, address: null, postalCode: null } });
      }
    }
    return current;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  if (!deleted) return privateJson({ ok: false, message: "آدرس پیدا نشد." }, { status: 404 });
  return privateJson({ ok: true, message: "آدرس حذف شد." });
}
