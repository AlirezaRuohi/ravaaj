import {
  isValidIntegerInput,
  isValidPublicHttpUrl,
  isValidTextInput,
  normalizeInputDigits,
  isValidIsoDateTime,
} from "@/lib/validation/input-validation";
import {
  PERFORMANCE_ALERT_METRICS,
  PERFORMANCE_ALERT_OPERATORS,
  PERFORMANCE_ALERT_WINDOWS,
  type PerformanceAlertMetric,
  type PerformanceAlertOperator,
} from "@/lib/revenue/growth-policy";

export type GrowthToolName = "feedback" | "alert" | "offer";
export type GrowthToolOperation = "create" | "update";
export type MutableGrowthToolStatus = "active" | "paused";

export class GrowthToolError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "GrowthToolError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function invalid(message = "یکی از فیلدهای ارسالی معتبر نیست.", code = "INVALID_INPUT"): never {
  throw new GrowthToolError(code, message, 400);
}

export function text(value: unknown, max: number, multiline = false) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" || !isValidTextInput(value, { max, multiline })) {
    invalid("یکی از فیلدهای متنی از محدودیت طول یا قالب مجاز خارج است.");
  }
  return value.trim();
}

export function requiredText(value: unknown, max: number, label: string, min = 3, multiline = false) {
  const result = text(value, max, multiline);
  if (!isValidTextInput(result, { min, max, multiline })) {
    invalid(label + " باید بین " + min + " تا " + max + " نویسه باشد.");
  }
  return result;
}

export function mutableStatus(value: unknown): MutableGrowthToolStatus {
  if (value === "active" || value === "paused") return value;
  invalid("وضعیت ابزار رشد معتبر نیست.", "INVALID_STATUS");
}

export function boundedInteger(value: unknown, min: number, max: number, label: string) {
  if (!isValidIntegerInput(value, { min, max })) {
    invalid(label + " باید عدد صحیح بین " + min + " و " + max + " باشد.", "INVALID_NUMBER");
  }
  return Number(normalizeInputDigits(value));
}

export function performanceAlertWindow(value: unknown) {
  const parsed = boundedInteger(value, 1, 30, "بازه هشدار");
  if (!(PERFORMANCE_ALERT_WINDOWS as readonly number[]).includes(parsed)) {
    invalid("بازه هشدار باید ۱، ۷ یا ۳۰ روز باشد.", "INVALID_WINDOW");
  }
  return parsed;
}

export function safeHttpUrl(value: unknown) {
  const raw = text(value, 500);
  if (!raw) return null;
  if (!isValidPublicHttpUrl(raw, { max: 500 })) {
    invalid("لینک پیشنهاد ویژه باید یک آدرس عمومی معتبر با http یا https باشد.", "INVALID_URL");
  }
  return new URL(raw).toString();
}

export function parseDate(value: unknown, fallback?: Date) {
  const raw = text(value, 80);
  if (!raw) {
    if (fallback) return fallback;
    invalid("زمان پیشنهاد ویژه الزامی است.", "INVALID_DATE");
  }
  if (!isValidIsoDateTime(raw)) {
    invalid("زمان پیشنهاد ویژه باید یک تاریخ ISO معتبر باشد.", "INVALID_DATE");
  }
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) invalid("زمان پیشنهاد ویژه معتبر نیست.", "INVALID_DATE");
  return date;
}

export function isGrowthToolName(value: string): value is GrowthToolName {
  return value === "feedback" || value === "alert" || value === "offer";
}

function assertAllowedFields(
  tool: GrowthToolName,
  body: Record<string, unknown>,
  operation: GrowthToolOperation,
) {
  const fields: Record<GrowthToolName, string[]> = {
    feedback: ["title", "prompt", "status", "allowAnonymous"],
    alert: ["metric", "operator", "threshold", "windowDays", "cooldownHours", "status"],
    offer: ["title", "description", "ctaLabel", "ctaUrl", "startsAt", "endsAt", "status"],
  };
  const allowed = new Set(["tool", ...(operation === "update" ? ["id"] : []), ...fields[tool]]);
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    invalid("درخواست ابزار رشد شامل فیلد ناشناخته است.");
  }
  if (body.tool !== tool) invalid("نوع ابزار رشد با اطلاعات ارسالی هماهنگ نیست.");
  if (operation === "create" && Object.prototype.hasOwnProperty.call(body, "id")) {
    invalid("شناسه ابزار در زمان ایجاد نباید ارسال شود.");
  }
  if (operation === "update") {
    if (typeof body.id !== "string" || body.id !== body.id.trim() || !isValidTextInput(body.id, { min: 1, max: 128 })) {
      invalid("شناسه ابزار رشد معتبر نیست.");
    }
    if (!fields[tool].some((field) => Object.prototype.hasOwnProperty.call(body, field))) {
      invalid("برای ویرایش ابزار، حداقل یک فیلد معتبر ارسال کن.");
    }
  }
}

export function validateGrowthToolPayload(
  tool: GrowthToolName,
  value: unknown,
  operation: GrowthToolOperation,
): void {
  if (!isRecord(value)) invalid("ساختار اطلاعات ابزار رشد معتبر نیست.");
  const body = value;
  assertAllowedFields(tool, body, operation);

  if (Object.prototype.hasOwnProperty.call(body, "status")) mutableStatus(body.status);

  if (tool === "feedback") {
    if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "title")) {
      requiredText(body.title, 120, "عنوان فرم");
    }
    if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "prompt")) {
      requiredText(body.prompt, 1000, "متن درخواست بازخورد", 3, true);
    }
    if (Object.prototype.hasOwnProperty.call(body, "allowAnonymous") && typeof body.allowAnonymous !== "boolean") {
      invalid("تنظیم ناشناس‌بودن بازخورد معتبر نیست.");
    }
    return;
  }

  if (tool === "alert") {
    if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "metric")) {
      const metric = text(body.metric, 40);
      if (!(PERFORMANCE_ALERT_METRICS as readonly string[]).includes(metric)) {
        invalid("شاخص هشدار معتبر نیست.", "INVALID_METRIC");
      }
    }
    if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "operator")) {
      const operator = text(body.operator, 10);
      if (!(PERFORMANCE_ALERT_OPERATORS as readonly string[]).includes(operator)) {
        invalid("شرط هشدار معتبر نیست.", "INVALID_OPERATOR");
      }
    }
    if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "threshold")) {
      boundedInteger(body.threshold, 0, Number.MAX_SAFE_INTEGER, "آستانه هشدار");
    }
    if (Object.prototype.hasOwnProperty.call(body, "windowDays")) performanceAlertWindow(body.windowDays);
    if (Object.prototype.hasOwnProperty.call(body, "cooldownHours")) boundedInteger(body.cooldownHours, 1, 168, "فاصله هشدار");
    return;
  }

  if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "title")) {
    requiredText(body.title, 140, "عنوان پیشنهاد");
  }
  if (Object.prototype.hasOwnProperty.call(body, "description")) text(body.description, 1000, true);
  if (Object.prototype.hasOwnProperty.call(body, "ctaLabel")) text(body.ctaLabel, 80);
  if (Object.prototype.hasOwnProperty.call(body, "ctaUrl")) safeHttpUrl(body.ctaUrl);
  if (Object.prototype.hasOwnProperty.call(body, "startsAt")) parseDate(body.startsAt, operation === "create" ? new Date() : undefined);
  if (operation === "create" || Object.prototype.hasOwnProperty.call(body, "endsAt")) parseDate(body.endsAt);
}

export function parseGrowthFeedbackRating(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value === "number") {
    if (Number.isInteger(value) && value >= 1 && value <= 5) return value;
    invalid("امتیاز باید بین ۱ تا ۵ باشد.", "INVALID_RATING");
  }
  if (typeof value === "string") {
    const normalized = normalizeInputDigits(value).trim();
    if (/^[1-5]$/u.test(normalized)) return Number(normalized);
  }
  invalid("امتیاز باید بین ۱ تا ۵ باشد.", "INVALID_RATING");
}
