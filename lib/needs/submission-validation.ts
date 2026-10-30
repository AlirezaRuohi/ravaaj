import {
  isValidIntegerInput,
  isValidPublicHttpUrl,
  isValidSlug,
  isValidTextInput,
} from "@/lib/validation/input-validation";
import { NEED_TAG_LIMIT } from "@/lib/content-taxonomy";

export type NeedSubmissionValidationIssue = {
  field: string;
  message: string;
};

export function validateNeedSubmission(
  input: Record<string, unknown>,
  options: { requireBase?: boolean; contentKind?: "need" | "idea" } = {},
): NeedSubmissionValidationIssue[] {
  const issues: NeedSubmissionValidationIssue[] = [];
  const contentKind = options.contentKind ?? (input.contentKind === "idea" ? "idea" : "need");
  const requireBase = options.requireBase === true;

  const add = (field: string, message: string) => {
    if (!issues.some((issue) => issue.field === field)) issues.push({ field, message });
  };

  const rules: Array<[string, string, number, boolean?]> = [
    ["title", "عنوان", contentKind === "idea" ? 120 : 110],
    ["summary", "توضیح زیر عنوان", 140, true],
    ["category", "دسته‌بندی", 80],
    ["description", "شرح نیاز", 3000, true],
    ["problem", "صورت مسئله", contentKind === "idea" ? 1000 : 500, true],
    ["solution", "راه‌حل پیشنهادی", contentKind === "idea" ? 1500 : 700, true],
    ["targetAudience", "مخاطب هدف", 200],
    ["audience", "مخاطب هدف", 200],
    ["ideaMaturity", "مرحله بلوغ ایده", 80],
    ["builderUpdateText", "به‌روزرسانی سازنده", 3000, true],
  ];

  for (const [field, label, max, multiline] of rules) {
    const value = input[field];
    if (value === undefined || value === null) continue;
    const required = requireBase && ["title", "summary", "category", "description", "problem"].includes(field);
    if (required && !isValidTextInput(value, { min: 2, max, multiline: multiline === true })) {
      add(field, `${label} را کامل و در محدوده مجاز وارد کن.`);
      continue;
    }
    if (value !== "" && !isValidTextInput(value, { max, multiline: multiline === true })) {
      add(field, `${label} بیش از حد مجاز یا دارای نویسه نامعتبر است.`);
    }
  }

  if (requireBase) {
    for (const [field, label] of [["title", "عنوان"], ["summary", "توضیح زیر عنوان"], ["category", "دسته‌بندی"], ["description", "شرح نیاز"], ["problem", "صورت مسئله"]] as const) {
      const value = input[field];
      if (typeof value !== "string" || !value.trim()) add(field, `${label} را وارد کن.`);
    }
    if (contentKind === "idea" && (typeof input.solution !== "string" || input.solution.trim().length < 20)) {
      add("solution", "راه‌حل پیشنهادی ایده باید حداقل ۲۰ نویسه داشته باشد.");
    }
  }

  if (input.contentKind !== undefined && input.contentKind !== null
    && input.contentKind !== "need" && input.contentKind !== "idea") {
    add("contentKind", "نوع محتوای ارسالی معتبر نیست.");
  }

  if (input.slug !== undefined && input.slug !== null && input.slug !== "") {
    if (typeof input.slug !== "string" || !isValidSlug(input.slug, 70)) {
      add("slug", "شناسه صفحه فقط می‌تواند شامل حروف، اعداد و خط تیره باشد.");
    }
  }

  if (input.expectedPrice !== undefined && input.expectedPrice !== null && input.expectedPrice !== "") {
    if (!isValidIntegerInput(input.expectedPrice, { min: 0, max: 1_000_000_000_000 })) {
      add("expectedPrice", "مبلغ مورد انتظار باید یک عدد صحیح غیرمنفی و در محدوده مجاز باشد.");
    }
  }

  if (input.urgency !== undefined && input.urgency !== null && input.urgency !== "") {
    const raw = typeof input.urgency === "string" ? input.urgency.trim().toLowerCase() : "";
    if (!["low", "medium", "high", "کم", "متوسط", "بالا", "بالا (فوری)", "فوری"].includes(raw)) {
      add("urgency", "میزان فوریت انتخاب‌شده معتبر نیست.");
    }
  }

  if (input.tags !== undefined && input.tags !== null) {
    const tags = Array.isArray(input.tags)
      ? input.tags
      : typeof input.tags === "string"
        ? input.tags.split(/[،,؛;\n\r]+/u).map((item) => item.trim()).filter(Boolean)
        : null;
    if (!tags || tags.length > NEED_TAG_LIMIT
      || tags.some((tag) => !isValidTextInput(tag, { min: 1, max: 48 }))) {
      add("tags", `حداکثر ${NEED_TAG_LIMIT.toLocaleString("fa-IR")} برچسب معتبر با طول حداکثر ۴۸ نویسه مجاز است.`);
    } else {
      const normalized = tags.map((tag) => String(tag).trim().toLocaleLowerCase("fa-IR"));
      if (new Set(normalized).size !== normalized.length) add("tags", "برچسب تکراری مجاز نیست.");
    }
  }

  for (const field of ["demoUrl", "referenceUrl"] as const) {
    const value = input[field];
    if (value === undefined || value === null || value === "") continue;
    if (typeof value !== "string" || !isValidPublicHttpUrl(value, { max: 500, allowBareDomain: true })) {
      add(field, "لینک باید یک آدرس عمومی HTTPS معتبر باشد.");
    }
  }

  if (input.currentSolutions !== undefined && input.currentSolutions !== null) {
    if (!Array.isArray(input.currentSolutions) || input.currentSolutions.length > 8
      || input.currentSolutions.some((item) => {
        if (typeof item === "string") return !isValidTextInput(item, { min: 1, max: 320, multiline: true });
        if (!item || typeof item !== "object" || Array.isArray(item)) return true;
        const record = item as Record<string, unknown>;
        const title = record.title;
        const description = record.description ?? record.text ?? record.problem;
        return (!isValidTextInput(title, { max: 100 }) && !isValidTextInput(description, { max: 320, multiline: true }))
          || (title !== undefined && title !== "" && !isValidTextInput(title, { max: 100 }))
          || (description !== undefined && description !== "" && !isValidTextInput(description, { max: 320, multiline: true }));
      })) {
      add("currentSolutions", "حداکثر ۸ راه‌حل فعلی با عنوان و توضیح معتبر مجاز است.");
    }
  }

  if (input.timelineSteps !== undefined && input.timelineSteps !== null) {
    if (!Array.isArray(input.timelineSteps) || input.timelineSteps.length > 10
      || input.timelineSteps.some((item) => {
        if (typeof item === "string") return !isValidTextInput(item, { min: 1, max: 180 });
        if (!item || typeof item !== "object" || Array.isArray(item)) return true;
        const record = item as Record<string, unknown>;
        const date = record.date ?? record.time ?? record.dueAt;
        const status = record.status;
        return !isValidTextInput(record.title ?? record.name ?? record.label, { min: 1, max: 100 })
          || (date !== undefined && date !== null && date !== "" && !isValidTextInput(date, { max: 80 }))
          || (status !== undefined && status !== null && !isValidTextInput(status, { max: 30 }));
      })) {
      add("timelineSteps", "برنامه زمانی باید حداکثر ۱۰ مرحله با عنوان، تاریخ و وضعیت معتبر داشته باشد.");
    }
  }

  for (const field of ["allowPublic", "showTimeline"] as const) {
    if (input[field] !== undefined && input[field] !== null && typeof input[field] !== "boolean") {
      add(field, "مقدار انتخاب‌شده معتبر نیست.");
    }
  }

  if (input.ownerWorkspaceId !== undefined && input.ownerWorkspaceId !== null
    && (typeof input.ownerWorkspaceId !== "string"
      || (input.ownerWorkspaceId !== "" && (input.ownerWorkspaceId !== input.ownerWorkspaceId.trim()
        || !isValidTextInput(input.ownerWorkspaceId, { min: 1, max: 100 }))))) {
    add("ownerWorkspaceId", "شناسه فضای کاری معتبر نیست.");
  }

  return issues;
}
