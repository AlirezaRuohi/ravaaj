const SECOND = 1;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const USER_SESSION_COOKIE = "ravaj_session";
export const ADMIN_SESSION_COOKIE = "ravaj_admin_session";

export const USER_SESSION_ABSOLUTE_SECONDS = 30 * DAY;
export const ADMIN_SESSION_ABSOLUTE_SECONDS = 7 * DAY;

function boundedSeconds(
  raw: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, Math.floor(parsed)));
}

/**
 * Idle timeouts are intentionally much shorter than absolute lifetime.
 * They are configurable without allowing deployments to accidentally disable
 * inactivity expiry or extend it beyond the absolute session lifetime.
 */
export const USER_SESSION_IDLE_SECONDS = boundedSeconds(
  process.env.USER_SESSION_IDLE_SECONDS,
  12 * HOUR,
  15 * MINUTE,
  USER_SESSION_ABSOLUTE_SECONDS,
);

export const ADMIN_SESSION_IDLE_SECONDS = boundedSeconds(
  process.env.ADMIN_SESSION_IDLE_SECONDS,
  30 * MINUTE,
  5 * MINUTE,
  ADMIN_SESSION_ABSOLUTE_SECONDS,
);

export function sessionDeadline(
  value: string | null | undefined,
  fallback: number,
) {
  const parsed = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}
