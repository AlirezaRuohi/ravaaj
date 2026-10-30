import { isValidTextInput } from "@/lib/validation/input-validation";
import {
  PAYMENT_GATEWAY_PROVIDERS,
  gatewayProviderImplemented,
  gatewayProviderSupportsMode,
} from "./gateway-catalog";

export type PaymentGatewayInput = {
  id?: string;
  key: string;
  displayName: string;
  provider: (typeof PAYMENT_GATEWAY_PROVIDERS)[number];
  mode: "sandbox" | "live";
  description: string | null;
  active: boolean;
  accessMode: "allowlist" | "authenticated";
  sortOrder: number;
  allowedUserIds: string[];
};

export type PaymentGatewayInputResult =
  | { ok: true; data: PaymentGatewayInput }
  | { ok: false; error: string };

export type PaymentGatewayIdMode = "forbidden" | "optional" | "required";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function invalid(error: string): PaymentGatewayInputResult {
  return { ok: false, error };
}

export function parsePaymentGatewayInput(
  value: unknown,
  options: { idMode?: PaymentGatewayIdMode } = {},
): PaymentGatewayInputResult {
  if (!isRecord(value)) return invalid("ساختار اطلاعات درگاه معتبر نیست.");

  const idMode = options.idMode ?? "optional";
  const allowedKeys = new Set([
    "id",
    "key",
    "displayName",
    "provider",
    "mode",
    "description",
    "active",
    "accessMode",
    "sortOrder",
    "allowedUserIds",
  ]);
  if (Object.keys(value).some((key) => !allowedKeys.has(key))) {
    return invalid("اطلاعات ارسالی درگاه شامل فیلد ناشناخته است.");
  }

  const hasId = Object.prototype.hasOwnProperty.call(value, "id");
  if (idMode === "forbidden" && hasId) return invalid("شناسه درگاه در زمان ایجاد نباید ارسال شود.");
  if (idMode === "required" && !hasId) return invalid("شناسه درگاه لازم است.");

  let id: string | undefined;
  if (hasId) {
    if (typeof value.id !== "string" || !isValidTextInput(value.id.trim(), { min: 1, max: 100 })) {
      return invalid("شناسه درگاه معتبر نیست.");
    }
    id = value.id.trim();
  }

  if (typeof value.key !== "string") return invalid("کلید فنی درگاه باید متن معتبر باشد.");
  const key = value.key.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/u.test(key)) {
    return invalid("کلید درگاه باید ۳ تا ۴۰ نویسه انگلیسی، عدد یا خط تیره باشد.");
  }

  if (typeof value.displayName !== "string" || !isValidTextInput(value.displayName, { min: 3, max: 100 })) {
    return invalid("نام نمایشی درگاه باید بین ۳ تا ۱۰۰ نویسه معتبر باشد.");
  }
  const displayName = value.displayName.trim();

  if (typeof value.provider !== "string"
    || !PAYMENT_GATEWAY_PROVIDERS.includes(value.provider as (typeof PAYMENT_GATEWAY_PROVIDERS)[number])) {
    return invalid("Provider درگاه پشتیبانی نمی‌شود.");
  }
  const provider = value.provider as PaymentGatewayInput["provider"];

  if (value.mode !== "sandbox" && value.mode !== "live") {
    return invalid("حالت اجرای درگاه معتبر نیست.");
  }
  const mode = value.mode;
  if (!gatewayProviderSupportsMode(provider, mode)) {
    return invalid("حالت انتخاب‌شده برای این Provider پشتیبانی نمی‌شود.");
  }

  if (typeof value.accessMode !== "string"
    || (value.accessMode !== "allowlist" && value.accessMode !== "authenticated")) {
    return invalid("دامنه دسترسی درگاه معتبر نیست.");
  }
  const accessMode = value.accessMode;

  if (typeof value.active !== "boolean") return invalid("وضعیت فعال‌بودن درگاه معتبر نیست.");
  const active = value.active;
  if (active && !gatewayProviderImplemented(provider)) {
    return invalid("Adapter این Provider هنوز پیاده‌سازی نشده و نمی‌تواند فعال شود.");
  }

  if (typeof value.sortOrder !== "number" || !Number.isSafeInteger(value.sortOrder)
    || value.sortOrder < 0 || value.sortOrder > 10_000) {
    return invalid("ترتیب نمایش باید عدد صحیحی بین صفر تا ۱۰۰۰۰ باشد.");
  }
  const sortOrder = value.sortOrder;

  if (!Array.isArray(value.allowedUserIds) || value.allowedUserIds.length > 1000) {
    return invalid("فهرست کاربران مجاز معتبر نیست؛ حداکثر ۱۰۰۰ کاربر قابل انتخاب است.");
  }
  const allowedUserIds: string[] = [];
  const seenUserIds = new Set<string>();
  for (const candidate of value.allowedUserIds) {
    if (typeof candidate !== "string" || !isValidTextInput(candidate.trim(), { min: 1, max: 80 })) {
      return invalid("شناسه یکی از کاربران مجاز معتبر نیست.");
    }
    const userId = candidate.trim();
    if (seenUserIds.has(userId)) return invalid("کاربر تکراری در فهرست دسترسی مجاز نیست.");
    seenUserIds.add(userId);
    allowedUserIds.push(userId);
  }

  if (active && accessMode === "allowlist" && allowedUserIds.length === 0) {
    return invalid("برای درگاه محدود، حداقل یک کاربر مجاز انتخاب کن.");
  }

  let description: string | null = null;
  if (value.description !== undefined && value.description !== null) {
    if (typeof value.description !== "string" || !isValidTextInput(value.description, { max: 500, multiline: true })) {
      return invalid("توضیح درگاه حداکثر ۵۰۰ نویسه معتبر می‌تواند داشته باشد.");
    }
    description = value.description.trim() || null;
  }

  return {
    ok: true,
    data: {
      ...(id ? { id } : {}),
      key,
      displayName,
      provider,
      mode,
      description,
      active,
      accessMode,
      sortOrder,
      allowedUserIds,
    },
  };
}
