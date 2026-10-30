import {
  isValidEmailAddress,
  isValidIranianMobile,
  isValidPersonName,
  isValidPublicHttpUrl,
  isValidTextInput,
  isValidIranianPostalCode,
} from "./input-validation";
import { citiesForProvince, parseIranLocation } from "@/lib/iran-locations";
import {
  PUBLIC_PROFILE_LIMITS,
  normalizePublicHttpUrl,
  normalizePublicImageUrl,
  normalizePublicSocialUrl,
} from "@/lib/public-profiles/validation";

export type ProfileInputIssue = {
  field: string;
  message: string;
};

const ORGANIZATION_TYPES = new Set(["startup", "company", "brand", "team", "other"]);

function has(input: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(input, key);
}

function optionalTextIssue(
  input: Record<string, unknown>,
  field: string,
  label: string,
  max: number,
  multiline = false,
  min = 0,
): ProfileInputIssue | null {
  if (!has(input, field) || input[field] === null || input[field] === undefined) return null;
  if (!isValidTextInput(input[field], { min, max, multiline })) {
    const range = min ? "بین " + min + " تا " : "حداکثر ";
    return { field, message: label + " باید " + range + max + " نویسه معتبر داشته باشد." };
  }
  return null;
}

function optionalUrlIssue(
  input: Record<string, unknown>,
  field: string,
  label: string,
  validator: (value: unknown) => boolean,
  max: number = PUBLIC_PROFILE_LIMITS.externalUrl,
): ProfileInputIssue | null {
  if (!has(input, field) || input[field] === null || input[field] === "" || input[field] === undefined) return null;
  if (typeof input[field] !== "string" || input[field].length > max || !validator(input[field])) {
    return { field, message: label + " باید یک آدرس عمومی معتبر باشد." };
  }
  return null;
}

export function validateAccountProfileInput(input: Record<string, unknown>): ProfileInputIssue[] {
  const issues: ProfileInputIssue[] = [];
  if (has(input, "name") && !isValidPersonName(input.name, { min: 3, max: 100 })) {
    issues.push({ field: "name", message: "نام باید بین ۳ تا ۱۰۰ نویسه و فقط شامل حروف معتبر باشد." });
  }
  if (has(input, "city")) {
    const value = input.city;
    if (typeof value !== "string" || !isValidTextInput(value, { max: 160 })) {
      issues.push({ field: "city", message: "استان و شهر انتخاب‌شده معتبر نیست." });
    } else if (value.trim()) {
      const location = parseIranLocation(value.trim());
      if (!location.province || !location.city || !citiesForProvince(location.province).includes(location.city as never)) {
        issues.push({ field: "city", message: "استان و شهر انتخاب‌شده معتبر نیست." });
      }
    }
  }
  if (has(input, "address")) {
    const value = input.address;
    if (typeof value !== "string" || (value.trim() !== "" && !isValidTextInput(value, { min: 10, max: 800, multiline: true }))) {
      issues.push({ field: "address", message: "نشانی باید خالی یا بین ۱۰ تا ۸۰۰ نویسه معتبر باشد." });
    }
  }
  if (has(input, "postalCode")) {
    const value = input.postalCode;
    if (typeof value !== "string" || (value.trim() !== "" && !isValidIranianPostalCode(value))) {
      issues.push({ field: "postalCode", message: "کد پستی باید دقیقاً ۱۰ رقم باشد." });
    }
  }
  if (has(input, "bio") && !isValidTextInput(input.bio, { max: 400, multiline: true })) {
    issues.push({ field: "bio", message: "معرفی کوتاه حداکثر ۴۰۰ نویسه معتبر می‌تواند داشته باشد." });
  }
  if (has(input, "email") && typeof input.email !== "string") {
    issues.push({ field: "email", message: "ایمیل حساب معتبر نیست." });
  }
  if (has(input, "avatar") && (typeof input.avatar !== "string" || input.avatar.length > 1200)) {
    issues.push({ field: "avatar", message: "شناسه یا نشانی آواتار معتبر نیست." });
  }
  const websiteIssue = optionalUrlIssue(input, "websiteUrl", "وب‌سایت", (value) => Boolean(normalizePublicHttpUrl(value)));
  if (websiteIssue) issues.push(websiteIssue);
  const linkedinIssue = optionalUrlIssue(input, "linkedinUrl", "لینکدین", (value) => Boolean(normalizePublicSocialUrl("linkedin", value)));
  if (linkedinIssue) issues.push(linkedinIssue);
  return issues;
}

export function validateWorkspaceIdentityInput(input: Record<string, unknown>): ProfileInputIssue[] {
  const issues: ProfileInputIssue[] = [];
  const textRules: Array<[string, string, number, number, boolean?]> = [
    ["displayName", "نام عمومی مجموعه", 100, 2],
    ["bio", "معرفی مجموعه", 1000, 0, true],
    ["industry", "حوزه فعالیت", 120, 0],
    ["city", "شهر", 80, 0],
  ];
  for (const [field, label, max, min, multiline] of textRules) {
    const issue = optionalTextIssue(input, field, label, max, multiline === true, min);
    if (issue) issues.push(issue);
  }
  if (has(input, "organizationType") && input.organizationType !== null && input.organizationType !== undefined
    && (typeof input.organizationType !== "string" || !ORGANIZATION_TYPES.has(input.organizationType))) {
    issues.push({ field: "organizationType", message: "نوع مجموعه از گزینه‌های مجاز انتخاب نشده است." });
  }
  if (has(input, "avatar") && input.avatar !== null && input.avatar !== undefined) {
    if (typeof input.avatar !== "string" || input.avatar.length > 500
      || (input.avatar.trim() !== "" && !normalizePublicImageUrl(input.avatar))) {
      issues.push({ field: "avatar", message: "آدرس تصویر مجموعه باید یک تصویر HTTPS معتبر از فضای رسانه‌ای رواج باشد." });
    }
  }
  const websiteIssue = optionalUrlIssue(input, "websiteUrl", "وب‌سایت", (value) => Boolean(normalizePublicHttpUrl(value)));
  if (websiteIssue) issues.push(websiteIssue);
  const linkedinIssue = optionalUrlIssue(input, "linkedinUrl", "لینکدین", (value) => Boolean(normalizePublicSocialUrl("linkedin", value)));
  if (linkedinIssue) issues.push(linkedinIssue);
  return issues;
}

export function validatePublicProfileTextInput(input: Record<string, unknown>): ProfileInputIssue[] {
  const issues: ProfileInputIssue[] = [];
  const rules: Array<[string, string, number, boolean?]> = [
    ["displayName", "نام نمایشی", PUBLIC_PROFILE_LIMITS.displayName],
    ["headline", "عنوان کوتاه", PUBLIC_PROFILE_LIMITS.headline],
    ["bio", "معرفی عمومی", PUBLIC_PROFILE_LIMITS.bio, true],
    ["publicCity", "شهر عمومی", PUBLIC_PROFILE_LIMITS.location],
  ];
  for (const [field, label, max, multiline] of rules) {
    const value = input[field];
    if (value === undefined || value === null || value === "") continue;
    if (!isValidTextInput(value, { max, multiline: multiline === true })) {
      issues.push({ field, message: label + " بیش از حد مجاز یا دارای نویسه نامعتبر است." });
    }
  }
  return issues;
}

export function validatePublicTeamInviteInput(input: Record<string, unknown>): ProfileInputIssue[] {
  const issues: ProfileInputIssue[] = [];
  const identifier = input.identifier;
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 160) {
    issues.push({ field: "identifier", message: "ایمیل یا شماره موبایل همکار را کامل و معتبر وارد کن." });
  } else {
    const normalized = identifier.trim();
    const valid = normalized.includes("@") ? isValidEmailAddress(normalized) : isValidIranianMobile(normalized);
    if (!valid) issues.push({ field: "identifier", message: "ایمیل یا شماره موبایل همکار معتبر نیست." });
  }
  if (!isValidTextInput(input.displayName, { min: 2, max: PUBLIC_PROFILE_LIMITS.displayName })) {
    issues.push({ field: "displayName", message: "نام عمومی باید بین ۲ تا ۱۰۰ نویسه معتبر باشد." });
  }
  if (!isValidTextInput(input.publicTitle, { min: 2, max: PUBLIC_PROFILE_LIMITS.headline })) {
    issues.push({ field: "publicTitle", message: "عنوان عضو باید بین ۲ تا ۱۴۰ نویسه معتبر باشد." });
  }
  if (input.publicBio != null && !isValidTextInput(input.publicBio, { max: PUBLIC_PROFILE_LIMITS.bio, multiline: true })) {
    issues.push({ field: "publicBio", message: "معرفی عمومی حداکثر ۱۲۰۰ نویسه معتبر می‌تواند داشته باشد." });
  }
  for (const [field, label] of [["portfolioUrl", "نمونه‌کار"], ["websiteUrl", "وب‌سایت"]] as const) {
    const value = input[field];
    if (value == null || value === "") continue;
    if (typeof value !== "string" || !isValidPublicHttpUrl(value, { max: PUBLIC_PROFILE_LIMITS.externalUrl, httpsOnly: true, allowBareDomain: true })) {
      issues.push({ field, message: "آدرس " + label + " باید یک لینک عمومی HTTPS معتبر باشد." });
    }
  }
  if (input.avatarUrl != null && input.avatarUrl !== ""
    && (typeof input.avatarUrl !== "string" || input.avatarUrl.length > PUBLIC_PROFILE_LIMITS.externalUrl || !normalizePublicImageUrl(input.avatarUrl))) {
    issues.push({ field: "avatarUrl", message: "تصویر همکار باید از فضای رسانه‌ای معتبر رواج باشد." });
  }
  return issues;
}

export function validatePublicTeamMemberInput(input: Record<string, unknown>): ProfileInputIssue[] {
  const issues: ProfileInputIssue[] = [];
  if (has(input, "displayName") && input.displayName !== undefined
    && !isValidTextInput(input.displayName, { min: 2, max: PUBLIC_PROFILE_LIMITS.displayName })) {
    issues.push({ field: "displayName", message: "نام عمومی باید بین ۲ تا ۱۰۰ نویسه معتبر باشد." });
  }
  if (has(input, "publicTitle") && input.publicTitle !== undefined
    && !isValidTextInput(input.publicTitle, { min: 2, max: PUBLIC_PROFILE_LIMITS.headline })) {
    issues.push({ field: "publicTitle", message: "عنوان عمومی باید بین ۲ تا ۱۴۰ نویسه معتبر باشد." });
  }
  if (has(input, "publicBio") && input.publicBio !== undefined && input.publicBio !== null
    && !isValidTextInput(input.publicBio, { max: PUBLIC_PROFILE_LIMITS.bio, multiline: true })) {
    issues.push({ field: "publicBio", message: "معرفی عمومی حداکثر ۱۲۰۰ نویسه معتبر می‌تواند داشته باشد." });
  }
  for (const [field, label] of [["portfolioUrl", "نمونه‌کار"], ["websiteUrl", "وب‌سایت"]] as const) {
    if (!has(input, field) || input[field] === undefined || input[field] === null || input[field] === "") continue;
    if (typeof input[field] !== "string" || !isValidPublicHttpUrl(input[field], { max: PUBLIC_PROFILE_LIMITS.externalUrl, httpsOnly: true, allowBareDomain: true })) {
      issues.push({ field, message: "آدرس " + label + " باید یک لینک عمومی HTTPS معتبر باشد." });
    }
  }
  if (has(input, "managerVisible") && input.managerVisible !== undefined && typeof input.managerVisible !== "boolean") {
    issues.push({ field: "managerVisible", message: "وضعیت نمایش عضو معتبر نیست." });
  }
  if (has(input, "publicOrder") && input.publicOrder !== undefined && (typeof input.publicOrder !== "number"
    || !Number.isInteger(input.publicOrder) || input.publicOrder < 0 || input.publicOrder > 10_000)) {
    issues.push({ field: "publicOrder", message: "ترتیب نمایش عضو باید یک عدد صحیح بین صفر تا ۱۰۰۰۰ باشد." });
  }
  if (has(input, "remove") && input.remove !== undefined && typeof input.remove !== "boolean") {
    issues.push({ field: "remove", message: "وضعیت حذف عضو معتبر نیست." });
  }
  return issues;
}

export function validateCompleteProfileInput(input: Record<string, unknown>): ProfileInputIssue[] {
  const issues: ProfileInputIssue[] = [];
  if (!isValidPersonName(input.name, { min: 3, max: 100 })) {
    issues.push({ field: "name", message: "نام باید بین ۳ تا ۱۰۰ نویسه و فقط شامل حروف معتبر باشد." });
  }
  if (has(input, "accountMode") && input.accountMode !== "personal" && input.accountMode !== "business") {
    issues.push({ field: "accountMode", message: "نوع حساب انتخاب‌شده معتبر نیست." });
  }
  if (input.accountMode === "business") {
    if (!isValidTextInput(input.organizationName, { min: 2, max: 100 })) {
      issues.push({ field: "organizationName", message: "نام مجموعه باید بین ۲ تا ۱۰۰ نویسه معتبر باشد." });
    }
    if (typeof input.organizationType !== "string" || !ORGANIZATION_TYPES.has(input.organizationType)) {
      issues.push({ field: "organizationType", message: "نوع مجموعه را از گزینه‌های مجاز انتخاب کن." });
    }
    for (const [field, label, max] of [
      ["organizationIndustry", "حوزه فعالیت", 120],
      ["organizationCity", "شهر", 80],
    ] as const) {
      const issue = optionalTextIssue(input, field, label, max);
      if (issue) issues.push(issue);
    }
    const websiteIssue = optionalUrlIssue(input, "organizationWebsite", "وب‌سایت مجموعه", (value) =>
      isValidPublicHttpUrl(value, { max: 300, allowBareDomain: true }), 300);
    if (websiteIssue) issues.push(websiteIssue);
    if (has(input, "organizationSlug") && input.organizationSlug !== undefined && input.organizationSlug !== null
      && !isValidTextInput(input.organizationSlug, { max: 64 })) {
      issues.push({ field: "organizationSlug", message: "شناسه عمومی مجموعه بیش از حد طولانی یا نامعتبر است." });
    }
  }
  if (has(input, "referralCode") && input.referralCode != null && input.referralCode !== ""
    && (typeof input.referralCode !== "string" || input.referralCode.length > 64 || !/^[A-Za-z0-9-]+$/u.test(input.referralCode))) {
    issues.push({ field: "referralCode", message: "کد معرف معتبر نیست." });
  }
  return issues;
}
