const enumeratedFields: Record<string, { label: string; options: Record<string, string>; limit: number }> = {
  goal: {
    label: "هدف از عضویت در رواج", limit: 4,
    options: {
      "discover": "کشف محصولات تازه",
      "share": "معرفی محصولم",
      "needs": "ثبت یا بررسی نیازها",
      "support": "همراهی با یک محصول",
    },
  },
  role: {
    label: "نقش‌ها", limit: 2,
    options: {
      "builder": "سازندهٔ محصول",
      "specialist": "کارمند یا متخصص",
      "freelance": "فریلنسر",
      "student": "دانشجو",
      "professor": "استاد دانشگاه",
      "researcher": "پژوهشگر",
      "mentor": "منتور",
      "investor": "سرمایه‌گذار",
      "other": "سایر",
    },
  },
  field: {
    label: "حوزه‌های فعالیت", limit: 8,
    options: {
      "design": "طراحی",
      "software": "توسعهٔ نرم‌افزار",
      "product": "مدیریت محصول",
      "marketing": "بازاریابی و فروش",
      "education": "آموزش",
      "research": "پژوهش",
      "data": "داده و هوش مصنوعی",
      "business": "کسب‌وکار",
    },
  },
  age: {
    label: "بازهٔ سنی", limit: 1,
    options: {
      "u18": "زیر ۱۸ سال",
      "18-24": "۱۸ تا ۲۴ سال",
      "25-34": "۲۵ تا ۳۴ سال",
      "35-44": "۳۵ تا ۴۴ سال",
      "45-54": "۴۵ تا ۵۴ سال",
      "55plus": "۵۵ سال و بیشتر",
      "skip": "ترجیح می‌دهم پاسخ ندهم",
    },
  },
  source: {
    label: "مسیر آشنایی با رواج", limit: 1,
    options: {
      "search": "جست‌وجو در گوگل",
      "friend": "معرفی دوست یا همکار",
      "instagram": "اینستاگرام",
      "telegram": "تلگرام",
      "linkedin": "لینکدین",
      "event": "دانشگاه یا رویداد",
      "media": "یک سایت یا رسانهٔ دیگر",
      "ai": "ابزار هوش مصنوعی مثل ChatGPT",
      "other": "از راه دیگری",
      "unknown": "یادم نیست",
    },
  },
};
const detailedSources = new Set(["instagram", "telegram", "linkedin", "event", "media", "ai", "other"]);
const productStages = ["ایده", "در حال ساخت", "آمادهٔ معرفی", "منتشر شده"];
const detailGroups: { roles: string[]; fields: Record<string, number> }[] = [
  { roles: ["professor", "researcher"], fields: { "research-area": 100, "academic-institution": 100 } },
  { roles: ["student"], fields: { "study-area": 100, "study-institution": 100 } },
  { roles: ["builder"], fields: { "product-name": 150, "product-stage": 30 } },
  { roles: ["specialist", "freelance"], fields: { "job-title": 100, portfolio: 180 } },
];

export type OnboardingAnswers = Record<string, string[]>;
export type OnboardingState = { answers: OnboardingAnswers; step: number; completed: boolean };

export function normalizeFieldName(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\s\u200c\u200d]+/gu, "");
}

export function parseOnboarding(input: Record<string, unknown>): OnboardingState | null {
  if (typeof input.completed !== "boolean" || typeof input.step !== "number" ||
      !Number.isInteger(input.step) || input.step < 0 || input.step > 2 ||
      !input.answers || typeof input.answers !== "object" || Array.isArray(input.answers)) return null;
  const raw = input.answers as Record<string, unknown>;
  const answers: OnboardingAnswers = {};

  function read(name: string, count: number, length: number, allowed?: string[]) {
    if (!Object.hasOwn(raw, name)) return [];
    const values = raw[name];
    if (!Array.isArray(values) || values.length > count ||
        values.some((value) => typeof value !== "string" || value.length > length ||
          (allowed && value !== "" && !allowed.includes(value)))) throw new Error("Invalid answer");
    const clean = [...new Set((values as string[]).map((value) => value.trim()).filter(Boolean))];
    if (clean.length) answers[name] = clean;
    return clean;
  }

  try {
    for (const [name, { limit, options }] of Object.entries(enumeratedFields)) read(name, limit, 20, Object.keys(options));
    const custom = read("custom-field", 8, 60);
    if (custom.some((value) => !/[\p{L}\p{N}]/u.test(value))) return null;
    if (custom.length) {
      answers["custom-field"] = [...new Map(custom.map((value) => [normalizeFieldName(value), value])).values()];
    }
    if (answers.source && detailedSources.has(answers.source[0])) read("source-details", 1, 120);
    for (const group of detailGroups) {
      if (!group.roles.some((role) => answers.role?.includes(role))) continue;
      for (const [name, length] of Object.entries(group.fields)) {
        read(name, 1, length, name === "product-stage" ? productStages : undefined);
      }
    }
    if (answers.portfolio && !["https:", "http:"].includes(new URL(answers.portfolio[0]).protocol)) return null;
  } catch {
    return null;
  }

  return { answers, step: input.step, completed: input.completed };
}


const detailLabels: Record<string, string> = {
  "research-area": "حوزهٔ تدریس یا پژوهش",
  "academic-institution": "دانشگاه یا مرکز پژوهشی",
  "study-area": "رشته و مقطع تحصیلی",
  "study-institution": "دانشگاه",
  "product-name": "نام یا لینک محصول",
  "product-stage": "مرحلهٔ محصول",
  "job-title": "عنوان شغلی یا تخصص",
  portfolio: "لینک نمونه‌کار",
  "source-details": "توضیح مسیر آشنایی",
};

export function onboardingOptionLabel(field: string, value: string) {
  const options = enumeratedFields[field]?.options;
  return options && Object.hasOwn(options, value) ? options[value] : value;
}

export function describeOnboardingAnswers(answers: OnboardingAnswers) {
  return [...Object.entries(enumeratedFields).map(([key, { label }]) => ({
    key,
    label,
    values: [
      ...(answers[key] ?? []).map((value) => onboardingOptionLabel(key, value)),
      ...(key === "field" ? answers["custom-field"] ?? [] : []),
    ],
  })), ...Object.entries(detailLabels).map(([key, label]) => ({
    key, label, values: answers[key] ?? [],
  }))].filter((row) => row.values.length > 0);
}

export type AdminOnboardingResponse =
  | { status: "not-started" | "draft" }
  | { status: "completed"; updatedAt: string; rows: ReturnType<typeof describeOnboardingAnswers> };
