import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma, PublicProfileVisibility } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { publicUser } from "@/lib/auth/user-payload";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import { validateUserOwnedMediaUrl } from "@/lib/admin/media-management";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { validateUsernamePolicy } from "@/lib/auth/username-policy";
import { normalizeReadyAvatarId } from "@/lib/avatars";
import { citiesForProvince, formatIranLocation, parseIranLocation } from "@/lib/iran-locations";
import { ensurePersonalWorkspaceForUser } from "@/lib/workspaces/service";
import { PUBLIC_PROFILE_LIMITS, normalizePublicHttpUrl, normalizePublicSocialLinks, normalizePublicSocialUrl } from "@/lib/public-profiles/validation";
import { isValidPersonName, isValidIranianPostalCode, isValidTextInput, normalizeInputDigits } from "@/lib/validation/input-validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const workspace = await ensurePersonalWorkspaceForUser(userId);
  const snapshot = await prisma.workspace.findUnique({
    where: { id: workspace.id },
    select: { websiteUrl: true, publicProfile: { select: { socialLinks: true } } },
  });
  if (!snapshot) return NextResponse.json({ message: "هویت سازنده پیدا نشد." }, { status: 404 });
  const socialLinks = normalizePublicSocialLinks(snapshot.publicProfile?.socialLinks);
  return NextResponse.json({
    ok: true,
    websiteUrl: snapshot.websiteUrl ?? "",
    linkedinUrl: socialLinks.find((link) => link.kind === "linkedin")?.url ?? "",
  }, { headers: { "Cache-Control": "private, no-store" } });
}


export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  }
  const limit = await consumeRateLimit({ namespace: "profile-update", identifier: userId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const existingAccount = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true, email: true },
  });
  if (!existingAccount) return NextResponse.json({ message: "حساب پیدا نشد." }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    username?: string;
    email?: string;
    city?: string;
    address?: string;
    postalCode?: string;
    bio?: string;
    avatar?: string;
    websiteUrl?: string;
    linkedinUrl?: string;
  };

  const websiteSubmitted = body.websiteUrl !== undefined;
  const linkedinSubmitted = body.linkedinUrl !== undefined;
  if (websiteSubmitted && (typeof body.websiteUrl !== "string" || body.websiteUrl.length > PUBLIC_PROFILE_LIMITS.externalUrl)) {
    return NextResponse.json({ message: "آدرس وب‌سایت یا سامانه معتبر نیست." }, { status: 400 });
  }
  if (linkedinSubmitted && (typeof body.linkedinUrl !== "string" || body.linkedinUrl.length > PUBLIC_PROFILE_LIMITS.externalUrl)) {
    return NextResponse.json({ message: "آدرس لینکدین معتبر نیست." }, { status: 400 });
  }
  const rawWebsite = body.websiteUrl?.trim() ?? "";
  const rawLinkedin = body.linkedinUrl?.trim() ?? "";
  const websiteUrl = rawWebsite ? normalizePublicHttpUrl(rawWebsite) : null;
  const linkedinUrl = rawLinkedin ? normalizePublicSocialUrl("linkedin", rawLinkedin) : null;
  if (websiteSubmitted && rawWebsite && !websiteUrl) {
    return NextResponse.json({ message: "آدرس وب‌سایت یا سامانه را به‌درستی وارد کن." }, { status: 400 });
  }
  if (linkedinSubmitted && rawLinkedin && !linkedinUrl) {
    return NextResponse.json({ message: "آدرس لینکدین باید متعلق به linkedin.com باشد." }, { status: 400 });
  }

  const data: Prisma.UserUpdateInput = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!isValidPersonName(name, { min: 3, max: 100 })) {
      return NextResponse.json({ message: "نام باید بین ۳ تا ۱۰۰ نویسه و فقط شامل حروف معتبر باشد." }, { status: 400 });
    }
    data.name = name;
  }

  if (body.username !== undefined) {
    const username = validateUsernamePolicy(body.username, { optional: true });
    if (!username.ok) {
      return NextResponse.json({ message: username.message }, { status: 400 });
    }
    data.username = username.username;
  }

  if (body.email !== undefined) {
    const requestedEmail = String(body.email).trim().toLowerCase() || null;
    if (requestedEmail !== existingAccount.email) {
      return NextResponse.json(
        { message: "تغییر ایمیل فقط با کد تأیید انجام می‌شود." },
        { status: 400 },
      );
    }
  }

  if (body.city !== undefined) {
    const rawLocation = String(body.city).trim();
    if (rawLocation.length > 160 || !isValidTextInput(rawLocation, { max: 160 })) {
      return NextResponse.json({ message: "استان و شهر انتخاب‌شده معتبر نیست." }, { status: 400 });
    }
    if (!rawLocation) {
      data.city = null;
    } else {
      const location = parseIranLocation(rawLocation);
      if (!location.province || !location.city || !citiesForProvince(location.province).includes(location.city as never)) {
        return NextResponse.json({ message: "استان و شهر انتخاب‌شده معتبر نیست." }, { status: 400 });
      }
      data.city = formatIranLocation(location.province, location.city);
    }
  }
  if (body.address !== undefined) {
    const address = String(body.address).trim();
    if (address && !isValidTextInput(address, { min: 10, max: 800, multiline: true })) {
      return NextResponse.json({ message: "نشانی باید بین ۱۰ تا ۸۰۰ نویسه معتبر باشد." }, { status: 400 });
    }
    data.address = address || null;
  }
  if (body.postalCode !== undefined) {
    const postalCode = normalizeInputDigits(body.postalCode).trim();
    if (postalCode && !isValidIranianPostalCode(postalCode)) return NextResponse.json({ message: "کد پستی باید دقیقاً ۱۰ رقم باشد و نویسه دیگری نداشته باشد." }, { status: 400 });
    data.postalCode = postalCode || null;
  }
  if (body.bio !== undefined) {
    const bio = String(body.bio);
    if (!isValidTextInput(bio, { max: 400, multiline: true })) {
      return NextResponse.json({ message: "معرفی کوتاه حداکثر ۴۰۰ نویسه معتبر می‌تواند داشته باشد." }, { status: 400 });
    }
    data.bio = bio.trim() || null;
  }
  if (body.avatar !== undefined) {
    const avatar = String(body.avatar).trim().slice(0, 1200);
    if (!avatar) {
      data.avatar = null;
    } else {
      const readyAvatarId = normalizeReadyAvatarId(avatar);
      if (readyAvatarId) {
        data.avatar = readyAvatarId;
      } else {
        if (!isTrustedPersistedMediaUrl(avatar)) {
          return NextResponse.json(
            { message: "این آواتار قابل استفاده نیست. دوباره یکی از آواتارهای آماده را انتخاب کن یا تصویرت را بارگذاری کن." },
            { status: 400 },
          );
        }
        const owned = await validateUserOwnedMediaUrl({
          url: avatar,
          userId,
          usage: "avatar",
        });
        if (!owned) {
          return NextResponse.json(
            { message: "این تصویر به حساب تو تعلق ندارد. تصویر را دوباره از همین بخش بارگذاری کن." },
            { status: 403 },
          );
        }
        data.avatar = avatar;
      }
    }
  }

  try {
    let creatorLinks: { websiteUrl: string; linkedinUrl: string } | undefined;
    let creatorSlug: string | undefined;
    const user = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id: userId }, data });
      const location = parseIranLocation(updated.city);
      const validLocation = Boolean(
        location.province
        && location.city
        && citiesForProvince(location.province).includes(location.city as never),
      );
      const validAddress = Boolean(updated.address && updated.address.trim().length >= 10);
      const validPostalCode = Boolean(updated.postalCode && /^\d{10}$/.test(updated.postalCode));
      const validRecipient = Boolean(updated.name && updated.name.trim().length >= 3 && updated.phone);

      const addressFieldsWereSubmitted = body.city !== undefined || body.address !== undefined || body.postalCode !== undefined;
      if (validLocation && validAddress && validPostalCode && validRecipient) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user-addresses:${userId}`}))`;
        const currentAddress = await tx.userAddress.findFirst({
          where: { userId },
          orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
          select: { id: true },
        });
        const addressData = {
          label: "نشانی حساب",
          recipientName: updated.name!,
          recipientPhone: updated.phone!,
          province: location.province,
          city: location.city,
          address: updated.address!,
          postalCode: updated.postalCode!,
          isDefault: true,
        };
        if (currentAddress) {
          await tx.userAddress.deleteMany({ where: { userId, NOT: { id: currentAddress.id } } });
          await tx.userAddress.update({ where: { id: currentAddress.id }, data: addressData });
        } else {
          await tx.userAddress.create({ data: { userId, ...addressData } });
        }
      } else if (addressFieldsWereSubmitted) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`user-addresses:${userId}`}))`;
        await tx.userAddress.deleteMany({ where: { userId } });
      }

      // A public person page has no stable address without a username. If the
      // user explicitly removes it, fail closed by returning the public profile
      // to private instead of silently republishing it under a future username.
      if (body.username !== undefined && !updated.username) {
        await tx.userPublicProfile.updateMany({
          where: { userId, visibility: { not: PublicProfileVisibility.private } },
          data: { visibility: PublicProfileVisibility.private },
        });
      }
      if (websiteSubmitted || linkedinSubmitted) {
        const personalWorkspace = await ensurePersonalWorkspaceForUser(userId, tx);
        const currentWorkspace = await tx.workspace.findUnique({
          where: { id: personalWorkspace.id },
          select: { websiteUrl: true, publicProfile: { select: { socialLinks: true } } },
        });
        if (!currentWorkspace) throw new Error("Personal workspace missing");
        const existingSocials = normalizePublicSocialLinks(currentWorkspace.publicProfile?.socialLinks);
        const savedLinkedin = existingSocials.find((link) => link.kind === "linkedin")?.url ?? "";
        const nextSocials = linkedinSubmitted
          ? [
              ...existingSocials.filter((link) => link.kind !== "linkedin"),
              ...(linkedinUrl ? [{ kind: "linkedin" as const, url: linkedinUrl }] : []),
            ]
          : existingSocials;

        if (websiteSubmitted) {
          await tx.workspace.update({ where: { id: personalWorkspace.id }, data: { websiteUrl } });
        }
        if (linkedinSubmitted && (currentWorkspace.publicProfile || nextSocials.length > 0)) {
          await tx.workspacePublicProfile.upsert({
            where: { workspaceId: personalWorkspace.id },
            create: {
              workspaceId: personalWorkspace.id,
              socialLinks: nextSocials as Prisma.InputJsonValue,
              visibility: PublicProfileVisibility.unlisted,
            },
            update: { socialLinks: nextSocials as Prisma.InputJsonValue },
          });
        }
        creatorLinks = {
          websiteUrl: websiteSubmitted ? websiteUrl ?? "" : currentWorkspace.websiteUrl ?? "",
          linkedinUrl: linkedinSubmitted ? linkedinUrl ?? "" : savedLinkedin,
        };
        creatorSlug = personalWorkspace.slug;
      }
      return updated;
    });
    if (creatorSlug) revalidatePath(`/creators/${encodeURIComponent(creatorSlug)}`);
    if (body.username !== undefined && existingAccount.username !== user.username) {
      if (existingAccount.username) revalidatePath(`/people/${encodeURIComponent(existingAccount.username)}`);
      if (user.username) revalidatePath(`/people/${encodeURIComponent(user.username)}`);
    }
    return NextResponse.json({ ok: true, user: publicUser(user), creatorLinks, message: "تغییرات ذخیره شد." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = error.meta?.target;
      const targetText = Array.isArray(target) ? target.join(",") : String(target ?? "");
      const isEmail = targetText.includes("email");
      const isAddress = targetText.includes("user_addresses")
        || targetText.includes("recipientName")
        || targetText.includes("postalCode");
      return NextResponse.json(
        { message: isEmail
          ? "این ایمیل قبلاً برای حساب دیگری ثبت شده."
          : isAddress
            ? "این آدرس برای همین گیرنده قبلاً ذخیره شده است."
            : "این نام کاربری قبلاً گرفته شده." },
        { status: 409 },
      );
    }
    return NextResponse.json({ message: "ذخیره تغییرات ناموفق بود." }, { status: 500 });
  }
}
