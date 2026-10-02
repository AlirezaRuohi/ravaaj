type SafeLogValue = string | number | boolean | null | undefined;

function sanitizeDiagnosticText(value: string) {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\b(?:token|secret|password|authorization|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi, "$1=[redacted]")
    .replace(/https?:\/\/[^\s?#]+\?[^\s#]*/gi, (url) => url.split("?")[0] + "?[redacted]")
    .replace(/\b\d{13,19}\b/g, "[redacted-number]")
    .slice(0, 500);
}

export function safeErrorSummary(error: unknown) {
  if (error instanceof Error) {
    const code = "code" in error && typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : undefined;
    return {
      name: error.name || "Error",
      code,
      message: sanitizeDiagnosticText(error.message || "Unknown error"),
    };
  }
  if (typeof error === "string") {
    return { name: "Error", message: sanitizeDiagnosticText(error) };
  }
  if (error && typeof error === "object" && "code" in error) {
    return {
      name: "Error",
      code: typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : undefined,
      message: "Non-standard server error",
    };
  }
  return { name: "Error", message: "Unknown server error" };
}

export function logServerError(
  event: string,
  error: unknown,
  context: Record<string, SafeLogValue> = {},
) {
  console.error(event, { ...context, error: safeErrorSummary(error) });
}

export function logServerWarning(
  event: string,
  context: Record<string, SafeLogValue> = {},
) {
  console.warn(event, context);
}
