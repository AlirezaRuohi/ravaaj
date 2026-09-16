import type { SecureUploadSession } from "./upload-session";

const RECOVERY_STALE_MS = 10_000;
const LOST_UPLOAD_MS = 5 * 60_000;

type RecoveryFailure = {
  code: string;
  message: string;
  retryable: boolean;
};

function sessionAgeMs(session: SecureUploadSession) {
  const updated = new Date(session.updatedAt).getTime();
  return Number.isFinite(updated) ? Math.max(0, Date.now() - updated) : Infinity;
}

export async function recoverStaleUploadSession(
  session: SecureUploadSession,
  dependencies: {
    finalize: () => Promise<Response>;
    refresh: () => Promise<SecureUploadSession | null>;
  },
): Promise<{ session: SecureUploadSession; failure?: RecoveryFailure }> {
  if (
    !["uploaded", "queued", "processing"].includes(session.status) ||
    !["image", "video"].includes(session.metadata.kind) ||
    sessionAgeMs(session) < RECOVERY_STALE_MS
  ) {
    return { session };
  }

  try {
    // The caller authenticated the owner. Reuse the same locked finalizer
    // without a second HTTP request through deployment protection or redirects.
    const response = await dependencies.finalize();
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const refreshed = await dependencies.refresh();
    const current = refreshed && refreshed.userId === session.userId ? refreshed : session;

    if (response.ok || response.status === 409 && body.code === "busy") {
      return { session: current };
    }
    if (response.status === 429) {
      return { session: current };
    }

    const code = typeof body.code === "string" ? body.code : "finalize_failed";
    const message =
      typeof body.message === "string"
        ? body.message
        : "تکمیل ثبت فایل ناموفق بود؛ دوباره فایل را انتخاب کن.";

    if (
      code === "upload_not_visible" &&
      sessionAgeMs(session) < LOST_UPLOAD_MS
    ) {
      return { session: current };
    }

    return {
      session: current,
      failure: {
        code,
        message,
        retryable: body.retryable !== false,
      },
    };
  } catch (error) {
    console.warn(
      "Upload status recovery failed",
      error instanceof Error ? error.message : error,
    );
    return {
      session,
      failure: {
        code: "recovery_network_failed",
        message: "ارتباط مرحله نهایی ثبت فایل قطع شد؛ دوباره تلاش کن.",
        retryable: true,
      },
    };
  }
}

