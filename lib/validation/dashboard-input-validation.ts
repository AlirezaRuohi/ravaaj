import {
  isValidTextInput,
  normalizeInputDigits,
} from "./input-validation";

export type DashboardTextRule = {
  label: string;
  max: number;
  min?: number;
  multiline?: boolean;
};

export function isPlainInputRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function validateDashboardTextFields(
  value: unknown,
  rules: Record<string, DashboardTextRule>,
): string | null {
  if (!isPlainInputRecord(value)) return "ساختار اطلاعات ارسالی معتبر نیست.";

  for (const [field, rule] of Object.entries(rules)) {
    if (!Object.prototype.hasOwnProperty.call(value, field)) continue;
    const candidate = value[field];
    if (candidate === undefined || candidate === null) continue;
    if (typeof candidate !== "string") return rule.label + " باید متن معتبر باشد.";

    const normalized = candidate.trim();
    if (!normalized && (rule.min ?? 0) === 0) continue;
    if (!isValidTextInput(candidate, {
      min: rule.min ?? 0,
      max: rule.max,
      multiline: rule.multiline ?? false,
    })) {
      return rule.label + " معتبر نیست؛ طول مجاز " +
        (rule.min && rule.min > 0 ? rule.min.toLocaleString("fa-IR") + " تا " : "حداکثر ") +
        rule.max.toLocaleString("fa-IR") + " نویسه است.";
    }
  }

  return null;
}

export function validateSupportTicketInput(value: unknown):
  | { ok: true; subject: string; message: string; category: string | null }
  | { ok: false; error: string } {
  if (!isPlainInputRecord(value)) return { ok: false, error: "اطلاعات تیکت معتبر نیست." };

  const subject = typeof value.subject === "string" ? value.subject.trim() : "";
  const message = typeof value.message === "string" ? value.message.trim() : "";
  const category = value.category === undefined || value.category === null
    ? ""
    : typeof value.category === "string" ? value.category.trim() : null;

  if (!isValidTextInput(subject, { min: 3, max: 120 })) {
    return { ok: false, error: "موضوع تیکت باید بین ۳ تا ۱۲۰ نویسه و در یک خط باشد." };
  }
  if (!isValidTextInput(message, { min: 5, max: 5000, multiline: true })) {
    return { ok: false, error: "توضیحات تیکت باید بین ۵ تا ۵۰۰۰ نویسه باشد." };
  }
  if (category === null || !isValidTextInput(category, { max: 60 })) {
    return { ok: false, error: "دسته‌بندی تیکت معتبر نیست." };
  }

  return { ok: true, subject, message, category: category || null };
}

export function validateSupportMessageInput(value: unknown):
  | { ok: true; message: string }
  | { ok: false; error: string } {
  if (typeof value !== "string") return { ok: false, error: "متن پیام معتبر نیست." };
  const message = value.trim();
  if (!isValidTextInput(message, { min: 1, max: 5000, multiline: true })) {
    return { ok: false, error: "متن پیام باید حداکثر ۵۰۰۰ نویسه و غیرخالی باشد." };
  }
  return { ok: true, message };
}

export function parseLocalizedIntegerAmount(
  value: unknown,
  bounds: { min: number; max: number },
): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= bounds.min && value <= bounds.max
      ? value
      : null;
  }
  if (typeof value !== "string") return null;

  const normalized = normalizeInputDigits(value).trim();
  if (!normalized || !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:٬\d{3})+)$/u.test(normalized)) return null;

  const amount = Number(normalized.replace(/[,٬]/gu, ""));
  return Number.isSafeInteger(amount) && amount >= bounds.min && amount <= bounds.max
    ? amount
    : null;
}
