import { randomUUID } from "node:crypto";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { isRedisDependencyError } from "@/lib/redis-errors";

/** Only explicit validation errors are safe to return to the caller. */
export class ProductValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductValidationError";
  }
}

export function productMutationFailure(error: unknown, operation: "create" | "update") {
  const requestId = randomUUID();
  const prismaCode = error && typeof error === "object" && "code" in error
    ? String(error.code ?? "")
    : "";
  let status = 500;
  let code = "PRODUCT_WRITE_FAILED";
  let message = "ذخیره محصول انجام نشد. کمی بعد دوباره تلاش کن.";

  if (error instanceof ProductValidationError) {
    status = 400;
    code = "PRODUCT_VALIDATION_FAILED";
    message = error.message;
  } else if (isDatabaseSchemaDriftError(error)) {
    status = 503;
    code = "DATABASE_MIGRATION_REQUIRED";
    message = "سرویس محصولات موقتاً آماده نیست. کمی بعد دوباره تلاش کن.";
  } else if (isRedisDependencyError(error)) {
    status = 503;
    code = "PRODUCT_STATE_STORE_UNAVAILABLE";
    message = "سرویس ثبت محصول موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن.";
  } else if (["P1001", "P1002", "P1008", "P1017", "P2024", "P2034"].includes(prismaCode)) {
    status = 503;
    code = "PRODUCT_DATABASE_UNAVAILABLE";
    message = "ارتباط با سرویس ذخیره محصولات موقتاً برقرار نیست. کمی بعد دوباره تلاش کن.";
  } else if (prismaCode === "P2002") {
    status = 409;
    code = "PRODUCT_CONFLICT";
    message = "محصولی با این شناسه ثبت شده است. فهرست محصولاتت را بررسی کن.";
  } else if (prismaCode === "P2003") {
    status = 409;
    code = "PRODUCT_RELATION_CONFLICT";
    message = "اطلاعات مرتبط با محصول تغییر کرده است. صفحه را دوباره باز کن.";
  }

  if (status >= 500) {
    console.error(`[products:${operation}] request failed`, { requestId, code, prismaCode, error });
  }

  return Response.json(
    { ok: false, code, message, requestId },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 503 ? { "Retry-After": "60" } : {}),
      },
    },
  );
}
