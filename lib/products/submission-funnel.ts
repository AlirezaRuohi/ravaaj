/**
 * Product-form telemetry is deliberately separate from product content.
 * Only enumerated events, modes, step numbers and validator field names are recorded.
 */
export const PRODUCT_FORM_SOURCE = "product_submission_form";

const EVENTS = ["entry_clicked", "form_started", "step_viewed", "draft_resumed", "draft_saved", "submit_attempted", "validation_blocked", "submitted"] as const;
const MODES = ["create", "draft", "correction"] as const;
const FIELDS = [
  "name", "kind", "category", "tags", "tagline", "shortDescription", "description", "stage",
  "coverImageUrl", "galleryUrls", "email", "website", "demoUrl", "purchaseUrl", "socialUrl",
  "badges", "acceptedTerms", "scheduledAt", "slug", "phone", "videoUrl", "iconImageUrl",
  "features", "suitableFor", "faq", "documents", "price", "priceNote", "problem", "solution",
  "competitiveAdvantage", "businessModel", "targetMarkets", "relatedLinks", "notes", "socialNetwork",
  "platform", "language", "accessModel", "launchAt", "telegram", "relatedProducts",
] as const;
const SESSION_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ProductFormEvent = (typeof EVENTS)[number];
type ProductFormMode = (typeof MODES)[number];

function oneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export function parseProductFormEvent(body: Record<string, unknown>) {
  const { sessionKey, event, mode, step, fields } = body;
  if (typeof sessionKey !== "string" || !SESSION_PATTERN.test(sessionKey) || !oneOf(EVENTS, event) || !oneOf(MODES, mode)) return null;
  if (event === "entry_clicked" && (mode !== "create" || step !== undefined)) return null;
  if (step !== undefined && (typeof step !== "number" || !Number.isInteger(step) || step < 0 || step > 3)) return null;
  if (event === "step_viewed" && step === undefined) return null;
  const validatorFields = event === "validation_blocked" && Array.isArray(fields)
    ? [...new Set(fields.filter((field) => oneOf(FIELDS, field)))].slice(0, 20)
    : [];
  if (event === "validation_blocked" && validatorFields.length === 0) return null;
  return {
    sessionKey,
    eventType: event,
    source: PRODUCT_FORM_SOURCE,
    metadata: { mode, ...(typeof step === "number" ? { step } : {}), ...(validatorFields.length ? { fields: validatorFields } : {}) },
  };
}

export function sendProductFormEvent(
  sessionKey: string, event: ProductFormEvent, mode: ProductFormMode, step?: number, fields?: string[],
) {
  const payload = parseProductFormEvent({ sessionKey, event, mode, step, fields });
  if (!payload) return;
  const endpoint = event === "entry_clicked" ? "/api/analytics/discovery" : "/api/me/product-submission-events";
  void fetch(endpoint, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionKey, event, ...payload.metadata }),
    keepalive: true,
  }).catch(() => {});
}


const ENTRY_KEY = "ravaaj:product-submission-entry";
const ENTRY_TTL_MS = 60 * 60_000;

export function beginProductSubmission() {
  const sessionKey = crypto.randomUUID();
  try {
    sessionStorage.setItem(ENTRY_KEY, JSON.stringify({ sessionKey, clickedAt: Date.now() }));
  } catch {
    // Registration remains available when the browser restricts storage.
  }
  return sessionKey;
}

export function takeProductSubmissionEntry() {
  try {
    const raw = sessionStorage.getItem(ENTRY_KEY);
    if (!raw) return undefined;
    sessionStorage.removeItem(ENTRY_KEY);
    const { sessionKey, clickedAt } = JSON.parse(raw);
    const age = Date.now() - Number(clickedAt);
    if (typeof sessionKey === "string" && SESSION_PATTERN.test(sessionKey) && age >= 0 && age < ENTRY_TTL_MS) {
      return sessionKey;
    }
  } catch {
    // An unlinked form session is still counted.
  }
}
