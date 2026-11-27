import { useEffect, useState } from "react";
import { secondsUntil } from "@/lib/auth/client-email-code-session";

type Lock = { identifier: string; deadline: number; remaining: number };
const keyFor = (identifier: string) => `rawag:otp-lock:${identifier}`;

export function useOtpVerificationLock(identifier: string) {
  const [lock, setLock] = useState<Lock>();
  const activeLock = lock?.identifier === identifier ? lock : undefined;
  const deadline = activeLock?.deadline;

  useEffect(() => {
    if (!identifier) return;
    try {
      const key = keyFor(identifier);
      const stored = Number(window.sessionStorage.getItem(key));
      const remaining = secondsUntil(stored);
      if (remaining > 0 && Number.isFinite(stored)) {
        queueMicrotask(() => setLock({ identifier, deadline: stored, remaining }));
      } else {
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // The server enforces the lock even when browser storage is unavailable.
    }
  }, [identifier]);

  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const remaining = secondsUntil(deadline);
      setLock((current) => current?.identifier === identifier && current.deadline === deadline
        ? remaining ? { ...current, remaining } : undefined
        : current);
      if (!remaining) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [deadline, identifier]);

  function acceptLock(data: { code?: string; retryAfter?: number }) {
    if (data.code !== "OTP_VERIFICATION_LOCKED" || !identifier) return false;
    const remaining = Number(data.retryAfter);
    if (!Number.isInteger(remaining) || remaining < 1) return false;
    const deadline = Date.now() + remaining * 1000;
    setLock({ identifier, deadline, remaining });
    try {
      window.sessionStorage.setItem(keyFor(identifier), String(deadline));
    } catch {
      // The in-memory countdown remains visible for this form.
    }
    return true;
  }

  return { lockedFor: activeLock?.remaining ?? 0, acceptLock };
}

export function OtpVerificationLockMessage({ seconds }: { seconds: number }) {
  if (seconds <= 0) return null;

  return (
    <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-950">
      <p role="status">به‌دلیل چند تلاش ناموفق، دریافت و تأیید کد موقتاً متوقف شد.</p>
      <p>تا دریافت کد تازه {seconds.toLocaleString("fa-IR")} ثانیه مانده است.</p>
    </div>
  );
}
