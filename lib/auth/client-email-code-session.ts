export type PendingEmailCodeSession = {
  email: string;
  expiresAt: number;
  resendAt: number;
  challengeExpiresAt?: number;
  requestId?: string;
  challengeId?: string;
  savedAt: number;
};

const MAX_SESSION_AGE_MS = 24 * 60 * 60 * 1000;

export const SIGN_IN_EMAIL_CODE_SESSION_KEY = "rawag:email-code:sign-in";
export const ADMIN_EMAIL_CODE_SESSION_KEY = "rawag:email-code:admin-mfa";

function isFiniteTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function readPendingEmailCodeSession(storageKey: string) {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return null;

    const value = JSON.parse(raw) as Partial<PendingEmailCodeSession>;
    if (
      typeof value.email !== "string"
      || !value.email.includes("@")
      || !isFiniteTimestamp(value.expiresAt)
      || !isFiniteTimestamp(value.resendAt)
      || !isFiniteTimestamp(value.savedAt)
      || (value.challengeExpiresAt !== undefined && !isFiniteTimestamp(value.challengeExpiresAt))
      || Date.now() - value.savedAt > MAX_SESSION_AGE_MS
      || (value.requestId !== undefined && typeof value.requestId !== "string")
      || (value.challengeId !== undefined && typeof value.challengeId !== "string")
    ) {
      window.sessionStorage.removeItem(storageKey);
      return null;
    }

    return value as PendingEmailCodeSession;
  } catch {
    return null;
  }
}

export function savePendingEmailCodeSession(
  storageKey: string,
  value: Omit<PendingEmailCodeSession, "savedAt">,
) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      storageKey,
      JSON.stringify({ ...value, savedAt: Date.now() } satisfies PendingEmailCodeSession),
    );
  } catch {
    // The in-memory form remains usable when storage is disabled.
  }
}

export function clearPendingEmailCodeSession(storageKey: string) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(storageKey);
  } catch {
    // No additional cleanup is needed when storage is unavailable.
  }
}

export function secondsUntil(timestamp: number) {
  return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
}
