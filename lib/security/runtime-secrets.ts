const DEVELOPMENT_SESSION_SECRET = "development-only-session-secret";

/**
 * Secrets used for signing OTP/MFA/action tokens must never silently fall back
 * to a public value in production. Keeping the development fallback here lets
 * local contributors run the UI without weakening a deployed instance.
 */
export function sessionSigningSecret() {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured with at least 32 characters in production.");
  }
  return DEVELOPMENT_SESSION_SECRET;
}

