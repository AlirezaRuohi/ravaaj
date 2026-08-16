import type { MediaOwnerType } from "@/lib/admin/media-management";

export type MediaOwnerPolicyInput = {
  ownerType: MediaOwnerType;
  requestedOwnerId: string;
  userId?: string;
  canonicalOwnerId?: string;
  ownerUserId?: string | null;
  canManageOwner?: boolean;
  status?: string | null;
  found?: boolean;
};

export type MediaOwnerPolicyDecision =
  | { ok: true; canAttach: boolean; canonicalOwnerId?: string }
  | { ok: false; status: number; error: string };

const PUBLIC_CONTENT_STATUSES = new Set(["approved", "published"]);

const labels: Partial<Record<MediaOwnerType, string>> = {
  product: "محصول",
  need: "نیاز",
  idea: "نیاز",
  campaign: "همراهی",
  creator: "سازنده",
  user: "حساب کاربری",
};

export function decideUserMediaOwnerAccess(
  input: MediaOwnerPolicyInput,
): MediaOwnerPolicyDecision {
  if (!input.userId)
    return { ok: false, status: 401, error: "برای آپلود ابتدا وارد شو." };
  if (input.ownerType === "none")
    return {
      ok: false,
      status: 400,
      error: "آپلود کاربر باید به یک موجودیت متعلق به خودش متصل باشد.",
    };
  if (!input.requestedOwnerId)
    return {
      ok: false,
      status: 400,
      error: "شناسه موجودیت برای اتصال رسانه ارسال نشده است.",
    };
  if (input.ownerType === "admin")
    return {
      ok: false,
      status: 403,
      error: "این نوع اتصال رسانه برای کاربر مجاز نیست.",
    };
  if (input.found === false)
    return {
      ok: false,
      status: 404,
      error: `${labels[input.ownerType] ?? "موجودیت"} پیدا نشد.`,
    };

  if (input.ownerType === "user") {
    if (input.requestedOwnerId !== input.userId)
      return {
        ok: false,
        status: 403,
        error: "اجازه اتصال رسانه به حساب کاربر دیگری را نداری.",
      };
    return { ok: true, canAttach: true, canonicalOwnerId: input.userId };
  }

  if (input.ownerUserId !== input.userId && !input.canManageOwner) {
    return {
      ok: false,
      status: 403,
      error: `اجازه تغییر رسانه ${labels[input.ownerType] ?? "موجودیت"} دیگری را نداری.`,
    };
  }

  return {
    ok: true,
    canAttach:
      input.ownerType === "creator" ||
      !PUBLIC_CONTENT_STATUSES.has(String(input.status ?? "")),
    canonicalOwnerId: input.canonicalOwnerId,
  };
}
