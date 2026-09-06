import { randomUUID } from "node:crypto";
import { databaseFailure } from "@/lib/db/error-policy";
import { PublicRequestError } from "@/lib/http/public-request-error";
import { isRedisDependencyError } from "@/lib/redis-errors";

/** Only explicit validation errors are safe to return to the caller. */
export class ProductValidationError extends PublicRequestError {
  constructor(message: string) {
    super(message, "PRODUCT_VALIDATION_FAILED");
    this.name = "ProductValidationError";
  }
}

export function productMutationFailure(error: unknown, operation: "create" | "update") {
  const requestId = randomUUID();
  const failure = databaseFailure(error);
  let status = 500;
  let code = "PRODUCT_WRITE_FAILED";
  let message = "ذخیره محصول انجام نشد. کمی بعد دوباره تلاش کن.";

  if (error instanceof PublicRequestError) {
    status = error.httpStatus;
    code = error.code;
    message = error.message;
  } else if (failure) {
    const productCodes: Record<string, string> = {
      DATABASE_SCHEMA_PENDING: "DATABASE_MIGRATION_REQUIRED",
      DATABASE_UNAVAILABLE: "PRODUCT_DATABASE_UNAVAILABLE",
      DUPLICATE_RECORD: "PRODUCT_CONFLICT",
      RELATED_RECORD_CONFLICT: "PRODUCT_RELATION_CONFLICT",
    };
    status = failure.status;
    code = productCodes[failure.body.code] ?? failure.body.code;
    message = failure.body.message;
  } else if (isRedisDependencyError(error)) {
    status = 503;
    code = "PRODUCT_STATE_STORE_UNAVAILABLE";
    message = "سرویس ثبت محصول موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن.";
  }

  if (status >= 500) {
    console.error("[products:" + operation + "] request failed", { requestId, code, error });
  }
  return Response.json(
    { ok: false, code, message, error: message, requestId },
    { status, headers: { "Cache-Control": "no-store", ...(status === 503 ? { "Retry-After": "60" } : {}) } },
  );
}
