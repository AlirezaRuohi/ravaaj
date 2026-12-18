import type { AuthChannel } from "@/lib/auth/identity";
import {
  completeOtpSend,
  createOtp,
  deleteOtp,
  releaseOtpSend,
  reserveOtpProviderCapacity,
  reserveOtpSend,
  OtpVerificationLockedError,
  OTP_DELIVERY_UNCERTAIN_SECONDS,
  OTP_SEND_COOLDOWN_SECONDS,
} from "@/lib/auth/otp";
import { isOtpDeliveryError } from "@/lib/auth/delivery";

export type OtpChallengeIssueResult =
  | {
      ok: true;
      code: string;
      expiresIn: number;
      reusedChallenge: boolean;
      resendAfter: number;
    }
  | {
      ok: false;
      reason:
        | "blocked"
        | "in-flight"
        | "cooldown"
        | "delivery-unknown"
        | "recipient-limit"
        | "provider-circuit"
        | "verification-locked"
        | "delivery-failed"
        | "recipient-invalid"
        | "delivery-uncertain";
      retryAfter?: number;
    };

type IssueOtpChallengeOptions = {
  channel: AuthChannel;
  destination: string;
  challengeIdentifier: string;
  exposeDevelopmentCode: boolean;
  deliver: (code: string, expiresIn: number) => Promise<unknown>;
};

function isProviderInvalidMailbox(message: string) {
  return /invalid[`'" ]*(to|email)|not a valid (email|address)|email address is invalid/i.test(message);
}

/**
 * Single delivery state machine for authentication OTPs. Routes are responsible
 * for validating their business context and IP limits; this function owns the
 * distributed recipient lock, resend stability, provider circuit breaker and
 * delivery-outcome handling.
 */
export async function issueOtpChallenge({
  channel,
  destination,
  challengeIdentifier,
  exposeDevelopmentCode,
  deliver,
}: IssueOtpChallengeOptions): Promise<OtpChallengeIssueResult> {
  // Share delivery budgets across all auth purposes for one destination. An
  // attacker cannot bypass SMS limits by alternating login/reset/link routes.
  const recipient = `${channel}:${destination}`;
  const reservation = await reserveOtpSend(recipient);
  if (!reservation.acquired) {
    return {
      ok: false,
      reason: reservation.reason,
      retryAfter: reservation.retryAfter,
    };
  }

  let challenge: Awaited<ReturnType<typeof createOtp>> | null = null;
  let providerAttemptStarted = false;

  try {
    challenge = await createOtp(challengeIdentifier);

    if (!exposeDevelopmentCode) {
      const capacity = await reserveOtpProviderCapacity(channel);
      if (!capacity.allowed) {
        if (challenge.createdNew) await deleteOtp(challengeIdentifier);
        await releaseOtpSend(recipient, reservation.token);
        return {
          ok: false,
          reason: "provider-circuit",
          retryAfter: capacity.retryAfter,
        };
      }

      providerAttemptStarted = true;
      try {
        await deliver(challenge.code, challenge.expiresIn);
      } catch (error) {
        if (isOtpDeliveryError(error)) {
          console.error("OTP provider delivery failed", {
            channel,
            kind: error.kind,
            message: error.message,
          });
        } else {
          console.error("OTP provider delivery failed", {
            channel,
            kind: "unexpected",
            message: error instanceof Error ? error.message : String(error),
          });
        }

        if (isOtpDeliveryError(error) && error.kind === "unknown") {
          // The provider may already have accepted the message. Keep the same
          // challenge and suppress retries long enough for a late SMS/email to
          // arrive instead of generating another code immediately.
          await completeOtpSend(recipient, reservation.token, "unknown");
          return {
            ok: false,
            reason: "delivery-uncertain",
            retryAfter: OTP_DELIVERY_UNCERTAIN_SECONDS,
          };
        }

        if (
          channel === "email" &&
          isOtpDeliveryError(error) &&
          error.kind === "rejected" &&
          isProviderInvalidMailbox(error.message)
        ) {
          if (challenge.createdNew) await deleteOtp(challengeIdentifier);
          await releaseOtpSend(recipient, reservation.token);
          return { ok: false, reason: "recipient-invalid" };
        }

        // Explicit provider rejection/configuration failure is safe to retry.
        // Delete only a challenge created by this unsent attempt; an existing
        // challenge may already be present on the user's device from a prior send.
        if (challenge.createdNew) await deleteOtp(challengeIdentifier);
        await releaseOtpSend(recipient, reservation.token);
        return { ok: false, reason: "delivery-failed" };
      }
    }

    await completeOtpSend(recipient, reservation.token, "accepted");
    return {
      ok: true,
      code: challenge.code,
      expiresIn: challenge.expiresIn,
      reusedChallenge: !challenge.createdNew,
      resendAfter: OTP_SEND_COOLDOWN_SECONDS,
    };
  } catch (error) {
    // Never delete a challenge after the provider call started: a network
    // failure here cannot prove whether a user-visible message was dispatched.
    if (challenge?.createdNew && !providerAttemptStarted) {
      await deleteOtp(challengeIdentifier).catch(() => undefined);
    }
    await releaseOtpSend(recipient, reservation.token).catch(() => undefined);
    if (error instanceof OtpVerificationLockedError) {
      return { ok: false, reason: "verification-locked", retryAfter: error.retryAfter };
    }
    throw error;
  }
}
