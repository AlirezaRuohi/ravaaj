export type RedisDependencyFailure = "capacity" | "unavailable" | null;

const CAPACITY_PATTERNS = [
  /max requests limit exceeded/i,
  /request limit exceeded/i,
  /quota(?: has)? exceeded/i,
  /monthly request limit/i,
];

const UNAVAILABLE_PATTERNS = [
  /ECONNREFUSED/i,
  /ECONNRESET/i,
  /ETIMEDOUT/i,
  /Connection is closed/i,
  /Connection timeout/i,
  /read ECONNRESET/i,
  /socket hang up/i,
  /max requests limit exceeded/i,
  /request limit exceeded/i,
  /quota(?: has)? exceeded/i,
];

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

export function redisDependencyFailure(error: unknown): RedisDependencyFailure {
  const message = errorMessage(error);
  if (CAPACITY_PATTERNS.some((pattern) => pattern.test(message))) return "capacity";
  if (UNAVAILABLE_PATTERNS.some((pattern) => pattern.test(message))) return "unavailable";
  return null;
}

export function isRedisDependencyError(error: unknown) {
  return redisDependencyFailure(error) !== null;
}

export function redisUnavailableResponse(options: {
  message?: string;
  retryAfter?: number;
  code?: string;
} = {}) {
  const retryAfter = Math.max(30, Math.floor(options.retryAfter ?? 60));
  return Response.json(
    {
      ok: false,
      errorCode: options.code ?? "AUTH_STATE_STORE_UNAVAILABLE",
      message: options.message ?? "سرویس ورود موقتاً در دسترس نیست. کمی بعد دوباره تلاش کن.",
      retryAfter,
    },
    {
      status: 503,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(retryAfter),
      },
    },
  );
}
