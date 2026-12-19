import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

export type ProductMutationResult = {
  ok: true;
  slug?: string;
  message?: string;
  pendingReview?: boolean;
  updatedAt?: string;
};

export class ProductMutationRequestError extends Error {
  readonly kind: "network" | "server" | "response";

  readonly status?: number;
  readonly fields: string[];
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, kind: "network" | "server" | "response", status?: number,
    fields: string[] = [], fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ProductMutationRequestError";
    this.kind = kind;
    this.status = status;
    this.fields = fields;
    this.fieldErrors = fieldErrors;
  }
}

export function normalizeProductMutationFieldErrors(rawFields: unknown, rawFieldErrors: unknown, fallbackMessage: string) {
  const source = rawFieldErrors && typeof rawFieldErrors === "object" && !Array.isArray(rawFieldErrors)
    ? rawFieldErrors as Record<string, unknown> : {};
  const fields = [...new Set([
    ...(Array.isArray(rawFields) ? rawFields.filter((field): field is string => typeof field === "string") : []),
    ...Object.keys(source),
  ])].filter((field) => /^[a-z][A-Za-z0-9]*$/.test(field)).slice(0, 20);
  const fieldErrors = Object.fromEntries(fields.map((field) => {
    const message = source[field];
    return [field, typeof message === "string" && message.trim() ? message : fallbackMessage];
  }));
  return { fields, fieldErrors };
}

function responseMessage(status: number) {
  if (status === 401) return "نشست ورودت پایان یافته است. دوباره وارد شو.";
  if (status === 403) return "اجازه ثبت یا ویرایش این محصول را نداری.";
  if (status === 413) return "حجم اطلاعات محصول بیش از حد مجاز است.";
  if (status === 429) return "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.";
  if (status >= 500) return "سرویس محصولات موقتاً پاسخ مناسبی نمی‌دهد. کمی بعد دوباره تلاش کن.";
  return "ذخیره محصول ناموفق بود. اطلاعات فرم را بررسی کن.";
}

export async function requestProductMutation(
  url: string,
  method: "POST" | "PATCH",
  payload: unknown,
  idempotencyKey?: string,
): Promise<ProductMutationResult> {
  // Serialization errors are local errors, not network failures.
  const body = JSON.stringify(payload);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
      credentials: "include",
      body,
    });
  } catch {
    throw new ProductMutationRequestError(
      "ارتباط با سرور رواج برقرار نشد. اتصال را بررسی کن؛ پیش از ارسال دوباره، فهرست محصولاتت را هم بررسی کن.",
      "network",
    );
  }

  const raw: unknown = await response.json().catch(() => null);
  const data = raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : null;
  if (!response.ok) {
    const message = typeof data?.message === "string" && data.message.trim()
      ? data.message
      : typeof data?.error === "string" && data.error.trim()
        ? data.error
        : responseMessage(response.status);
    const normalized = normalizeProductMutationFieldErrors(data?.fields, data?.fieldErrors, message);
    throw new ProductMutationRequestError(message, "server", response.status, normalized.fields, normalized.fieldErrors);
  }

  if (data?.ok !== true || (method === "POST" && (typeof data.slug !== "string" || !data.slug.trim()))) {
    // A proxy, expired deployment, or truncated response can return HTML/empty
    // data even with a successful status. Do not claim that the write failed
    // or automatically replay a POST whose outcome cannot be established.
    throw new ProductMutationRequestError(
      "نتیجه ذخیره محصول قابل تأیید نیست. پیش از ارسال دوباره، فهرست محصولاتت را بررسی کن.",
      "response",
    );
  }

  return {
    ok: true,
    slug: typeof data.slug === "string" ? data.slug : undefined,
    message: typeof data.message === "string" ? data.message : undefined,
    pendingReview: typeof data.pendingReview === "boolean" ? data.pendingReview : undefined,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
  };
}

type ProductMutationIntent = "draft" | "review";

export type ProductMutationAttempt = {
  intent: ProductMutationIntent;
  url: string;
  method: "POST" | "PATCH";
  payload: Record<string, unknown>;
  formSnapshot: string;
  idempotent: boolean;
};

type PendingProductMutation = ProductMutationAttempt & { key: string };

export type ProductMutationJournal = { current: PendingProductMutation | null };

export async function commitProductMutation(
  journal: ProductMutationJournal,
  attempt: ProductMutationAttempt,
  request = requestProductMutation,
) {
  const previous = journal.current;
  if (previous && previous.intent !== attempt.intent) {
    throw new Error("نتیجهٔ درخواست قبلی نامشخص است. ابتدا همان عملیات را دوباره انجام بده.");
  }
  // Keep the exact same serialized input and key after an ambiguous response.
  // Edits entered since that attempt belong to a separate mutation.
  const sent = previous ?? {
    ...attempt,
    payload: JSON.parse(JSON.stringify(attempt.payload)) as Record<string, unknown>,
    key: crypto.randomUUID(),
  };
  try {
    const result = await request(sent.url, sent.method, sent.payload, sent.idempotent ? sent.key : undefined);
    journal.current = null;
    return { result, sent, replayed: previous !== null };
  } catch (error) {
    const definitive = error instanceof ProductMutationRequestError
      && error.kind === "server"
      && error.status !== undefined
      && error.status >= 400 && error.status < 500;
    journal.current = previous ?? (!definitive && sent.idempotent ? sent : null);
    throw error;
  }
}
