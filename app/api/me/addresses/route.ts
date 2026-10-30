import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidIranianMobile, isValidIranianPostalCode, isValidTextInput, normalizeInputDigits, normalizeIranianPhone } from "@/lib/validation/input-validation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { citiesForProvince, formatIranLocation } from "@/lib/iran-locations";

export const dynamic = "force-dynamic";

type AddressPatchBody = {
  id?: string;
  isDefault?: boolean;
  label?: string;
  recipientName?: string;
  recipientPhone?: string;
  province?: string;
  city?: string;
  address?: string;
  postalCode?: string;
};

const MAX_SAVED_ADDRESSES = 1;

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
  const bodyResult = await readBoundedJsonObject(request, 32 * 1024);
  if (!bodyResult.ok) return privateJson({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as AddressPatchBody;
  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!isValidTextInput(id, { min: 1, max: 100 })) return privateJson({ ok: false, message: "شناسه آدرس معتبر نیست." }, { status: 400 });

  const optionalFields = ["label", "recipientName", "recipientPhone", "province", "city", "address", "postalCode"] as const;
  if (optionalFields.some((field) => body[field] !== undefined && typeof body[field] !== "string")) {
    return privateJson({ ok: false, message: "فیلدهای آدرس باید متن معتبر باشند." }, { status: 400 });
  }
  if (body.isDefault !== undefined && typeof body.isDefault !== "boolean") {
    return privateJson({ ok: false, message: "وضعیت آدرس معتبر نیست." }, { status: 400 });
  }

  const label = typeof body.label === "string" ? body.label.trim() || "آدرس ارسال" : undefined;
  const recipientName = typeof body.recipientName === "string" ? body.recipientName.trim() : undefined;
  const recipientPhone = typeof body.recipientPhone === "string" ? normalizeIranianPhone(body.recipientPhone) : undefined;
  const province = typeof body.province === "string" ? body.province.trim() : undefined;
  const city = typeof body.city === "string" ? body.city.trim() : undefined;
  const address = typeof body.address === "string" ? body.address.trim() : undefined;
  const postalCode = typeof body.postalCode === "string" ? normalizeInputDigits(body.postalCode).trim() : undefined;

  if (label !== undefined && !isValidTextInput(label, { max: 80 })) return privateJson({ ok: false, message: "عنوان آدرس حداکثر ۸۰ نویسه معتبر می‌تواند داشته باشد." }, { status: 400 });
  if (recipientName !== undefined && !isValidTextInput(recipientName, { min: 3, max: 120 })) return privateJson({ ok: false, message: "نام گیرنده باید بین ۳ تا ۱۲۰ نویسه معتبر باشد." }, { status: 400 });
  if (recipientPhone !== undefined && !isValidIranianMobile(recipientPhone)) return privateJson({ ok: false, message: "شماره همراه گیرنده معتبر نیست." }, { status: 400 });
  if (province !== undefined && !isValidTextInput(province, { min: 1, max: 80 })) return privateJson({ ok: false, message: "استان انتخاب‌شده معتبر نیست." }, { status: 400 });
  if (city !== undefined && !isValidTextInput(city, { min: 1, max: 80 })) return privateJson({ ok: false, message: "شهر انتخاب‌شده معتبر نیست." }, { status: 400 });
  if ((province !== undefined || city !== undefined) && (!province || !city || !citiesForProvince(province).includes(city as never))) {
    return privateJson({ ok: false, message: "استان و شهر انتخاب‌شده معتبر نیست." }, { status: 400 });
  }
  if (address !== undefined && !isValidTextInput(address, { min: 10, max: 800, multiline: true })) return privateJson({ ok: false, message: "نشانی باید بین ۱۰ تا ۸۰۰ نویسه معتبر باشد." }, { status: 400 });
  if (postalCode !== undefined && !isValidIranianPostalCode(postalCode)) return privateJson({ ok: false, message: "کد پستی باید دقیقاً ۱۰ رقم باشد." }, { status: 400 });

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user-addresses:${userId}`}))`;
    const current = await tx.userAddress.findFirst({ where: { id, userId } });
    if (!current) return null;
    const next = {
      label: label ?? current.label,
      recipientName: recipientName ?? current.recipientName,
      recipientPhone: recipientPhone ?? current.recipientPhone,
      province: province ?? current.province,
      city: city ?? current.city,
      address: address ?? current.address,
      postalCode: postalCode ?? current.postalCode,
    };
    if (!validOwnedAddressInput(next)) throw new Error("INVALID_ADDRESS");
    await tx.userAddress.deleteMany({ where: { userId, NOT: { id } } });
    const updated = await tx.userAddress.update({
      where: { id },
      data: {
        ...next,
        isDefault: true,
      },
    });
    await tx.user.update({
      where: { id: userId },
      data: {
        city: formatIranLocation(updated.province, updated.city),
        address: updated.address,
        postalCode: updated.postalCode,
      },
    });
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }).catch((error) => {
    if (error instanceof Error && error.message === "INVALID_ADDRESS") return "invalid" as const;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return "duplicate" as const;
    throw error;
  });
  if (result === "invalid") return privateJson({ ok: false, message: "استان، شهر، نشانی یا کد پستی این آدرس معتبر نیست." }, { status: 400 });
  if (result === "duplicate") return privateJson({ ok: false, message: "این آدرس برای همین گیرنده قبلاً ذخیره شده است." }, { status: 409 });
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
    await tx.userAddress.deleteMany({ where: { userId } });
    await tx.user.update({ where: { id: userId }, data: { city: null, address: null, postalCode: null } });
    return current;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  if (!deleted) return privateJson({ ok: false, message: "آدرس پیدا نشد." }, { status: 404 });
  return privateJson({ ok: true, message: "آدرس حذف شد." });
}
