const enumeratedFields: Record<string, { values: string[]; limit: number }> = {
  goal: { values: ["discover", "share", "needs", "support"], limit: 4 },
  role: { values: ["builder", "specialist", "freelance", "student", "professor", "researcher", "mentor", "investor", "other"], limit: 2 },
  field: { values: ["design", "software", "product", "marketing", "education", "research", "data", "business"], limit: 8 },
  age: { values: ["u18", "18-24", "25-34", "35-44", "45-54", "55plus", "skip"], limit: 1 },
  source: { values: ["search", "friend", "instagram", "telegram", "linkedin", "event", "media", "ai", "other", "unknown"], limit: 1 },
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
    for (const [name, { limit, values }] of Object.entries(enumeratedFields)) read(name, limit, 20, values);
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
