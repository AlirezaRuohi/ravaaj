/**
 * Central OTP policy for all public authentication challenge flows.
 *
 * Product rule: a user can request a fresh authentication OTP after 90 seconds.
 * Security rule: lowering the user-facing timer must not lower anti-abuse budgets.
 * The short challenge/cooldown window is therefore independent from IP, recipient
 * and provider budgets that operate over 15-minute/hour/day windows.
 */
function positiveInteger(raw: string | undefined, fallback: number, minimum: number) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(minimum, Math.floor(value));
}

function boundedTimingSeconds(raw: string | undefined) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return 90;
  return Math.min(180, Math.max(60, Math.floor(value)));
}

export const OTP_TIMING_SECONDS = boundedTimingSeconds(process.env.OTP_TIMING_SECONDS);
const recipientShortLimit = positiveInteger(process.env.OTP_RECIPIENT_15M_LIMIT, 4, 1);
const recipientDailyLimit = Math.max(
  recipientShortLimit,
  positiveInteger(process.env.OTP_RECIPIENT_24H_LIMIT, 8, 1),
);

export const OTP_POLICY = Object.freeze({
  challengeTtlSeconds: OTP_TIMING_SECONDS,
  resendCooldownSeconds: OTP_TIMING_SECONDS,
  deliveryUncertainSeconds: OTP_TIMING_SECONDS,
  // If a serverless invocation dies after starting provider delivery, keep the
  // reservation for the same user-facing window to avoid duplicate messages.
  sendReservationSeconds: OTP_TIMING_SECONDS,
  maxVerificationAttempts: 4,
  verificationLockSeconds: 120,

  // Cheap Edge/serverless shields. These run before Redis and cost no network I/O.
  requestProxyBurstLimit: 6,
  requestProxyBurstWindowSeconds: 10,
  requestLocalBurstLimit: 4,
  requestLocalBurstWindowSeconds: 10,

  // Distributed IP budget. A normal user requesting once every 90 seconds stays
  // below this budget, while sustained automation is suppressed for 15 minutes.
  requestIpLimit: 12,
  requestIpWindowSeconds: 15 * 60,

  // Recipient budgets count provider delivery attempts, not rejected requests.
  recipientShortWindowSeconds: 15 * 60,
  recipientShortLimit,
  recipientDailyWindowSeconds: 24 * 60 * 60,
  recipientDailyLimit,

  // Manual incident-response blocks are intentionally separate from resend TTL.
  manualBlockSeconds: 15 * 60,
});

export function otpProviderLimits(channel: "sms" | "email") {
  if (channel === "sms") {
    return {
      minute: positiveInteger(process.env.OTP_SMS_GLOBAL_PER_MINUTE, 200, 10),
      hour: positiveInteger(process.env.OTP_SMS_GLOBAL_PER_HOUR, 5_000, 100),
    };
  }
  return {
    minute: positiveInteger(process.env.OTP_EMAIL_GLOBAL_PER_MINUTE, 400, 20),
    hour: positiveInteger(process.env.OTP_EMAIL_GLOBAL_PER_HOUR, 10_000, 200),
  };
}
