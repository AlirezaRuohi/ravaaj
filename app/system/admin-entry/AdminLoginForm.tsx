"use client";

import Image from "next/image";
import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Mail,
} from "lucide-react";
import {
  ADMIN_EMAIL_CODE_SESSION_KEY,
  clearPendingEmailCodeSession,
  readPendingEmailCodeSession,
  savePendingEmailCodeSession,
  secondsUntil,
} from "@/lib/auth/client-email-code-session";
import { toEnglishDigits } from "@/lib/auth/phone";
import styles from "./login.module.css";

type LoginResponse = {
  message?: string;
  mfaRequired?: boolean;
  challengeId?: string;
  expiresIn?: number;
  resendIn?: number;
  challengeExpiresIn?: number;
  otpEmailTestBatchSent?: boolean;
  resetRequired?: boolean;
  redirectTo?: string;
};
type AuthMode = "login" | "recover-request" | "recover-reset";

const GENERIC_ERROR = "ورود انجام نشد. لطفاً دوباره تلاش کنید.";

function maskEmail(email: string) {
  const [name = "", domain = ""] = email.split("@");
  if (!name || !domain) return "ایمیل ثبت‌شده";
  const visibleName = name.length > 2 ? `${name.slice(0, 2)}•••` : `${name.slice(0, 1)}•••`;
  return `${visibleName}@${domain}`;
}

function formatCountdown(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export function AdminLoginForm() {
  const descriptionId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challengeId, setChallengeId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mfaExpiresAt, setMfaExpiresAt] = useState<number | null>(null);
  const [mfaResendAt, setMfaResendAt] = useState<number | null>(null);
  const [mfaChallengeExpiresAt, setMfaChallengeExpiresAt] = useState<number | null>(null);
  const [resending, setResending] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");

  useEffect(() => {
    const pending = readPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
    const challengeExpiresAt = pending?.challengeExpiresAt ?? pending?.expiresAt;
    if (!pending?.challengeId || !challengeExpiresAt || secondsUntil(challengeExpiresAt) === 0) {
      if (pending) clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      return;
    }

    queueMicrotask(() => {
      setEmail(pending.email);
      setChallengeId(pending.challengeId ?? "");
      setMfaExpiresAt(pending.expiresAt);
      setMfaResendAt(pending.resendAt);
      setMfaChallengeExpiresAt(challengeExpiresAt);
      setClock(Date.now());
    });
  }, []);

  useEffect(() => {
    if (!challengeId || !mfaExpiresAt) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [challengeId, mfaExpiresAt]);

  const mfaSecondsLeft = mfaExpiresAt
    ? Math.max(0, Math.ceil((mfaExpiresAt - clock) / 1_000))
    : 0;
  const mfaResendSecondsLeft = mfaResendAt
    ? Math.max(0, Math.ceil((mfaResendAt - clock) / 1_000))
    : 0;
  const mfaChallengeSecondsLeft = mfaChallengeExpiresAt
    ? Math.max(0, Math.ceil((mfaChallengeExpiresAt - clock) / 1_000))
    : 0;
  const isMfaStep = authMode === "login" && Boolean(challengeId);
  const maskedEmail = useMemo(() => maskEmail(email), [email]);

  function clearError() {
    if (error) setError("");
    if (notice) setNotice("");
  }

  function resetChallenge() {
    clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
    setChallengeId("");
    setMfaCode("");
    setMfaExpiresAt(null);
    setMfaResendAt(null);
    setMfaChallengeExpiresAt(null);
    setResending(false);
    setPassword("");
    setError("");
  }

  function openRecovery() {
    resetChallenge();
    setRecoveryCode("");
    setRecoveryPassword("");
    setRecoveryConfirm("");
    setAuthMode("recover-request");
  }

  async function resendMfaCode() {
    if (
      loading
      || resending
      || !challengeId
      || mfaChallengeSecondsLeft === 0
      || mfaResendSecondsLeft > 0
    ) return;

    setResending(true);
    setError("");
    setNotice("");

    try {
      const endpoint = window.location.pathname.replace(/\/+$/, "");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ action: "resend-mfa", challengeId }),
      });
      const data = (await response.json().catch(() => null)) as LoginResponse | null;

      if (!response.ok) {
        if (data?.resendIn) {
          setMfaResendAt(Date.now() + Math.max(1, Number(data.resendIn)) * 1_000);
        }
        if (data?.resetRequired) {
          resetChallenge();
        }
        throw new Error(data?.message || "ارسال مجدد کد انجام نشد.");
      }

      const now = Date.now();
      const expiresIn = Math.max(1, Number(data?.expiresIn) || 300);
      const resendIn = Math.max(1, Number(data?.resendIn) || 60);
      const challengeExpiresIn = Math.max(
        expiresIn,
        Number(data?.challengeExpiresIn) || mfaChallengeSecondsLeft || expiresIn,
      );
      const nextChallengeId = data?.challengeId || challengeId;
      const expiresAt = now + expiresIn * 1_000;
      const resendAt = now + resendIn * 1_000;
      const challengeExpiresAt = now + challengeExpiresIn * 1_000;

      setChallengeId(nextChallengeId);
      setMfaCode("");
      setMfaExpiresAt(expiresAt);
      setMfaResendAt(resendAt);
      setMfaChallengeExpiresAt(challengeExpiresAt);
      setClock(now);
      savePendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY, {
        email,
        challengeId: nextChallengeId,
        expiresAt,
        resendAt,
        challengeExpiresAt,
      });
      setNotice("کد جدید ارسال شد. فقط آخرین کد معتبر است.");
    } catch (caught) {
      const timedOut = caught instanceof DOMException && caught.name === "TimeoutError";
      setError(
        timedOut
          ? "پاسخی از سرور دریافت نشد. کمی بعد دوباره تلاش کنید."
          : caught instanceof Error
            ? caught.message
            : "ارسال مجدد کد انجام نشد.",
      );
    } finally {
      setResending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    // Password managers can paint autofilled values without dispatching the
    // input event React uses to update controlled state. FormData reads the
    // browser's actual field values at submit time, so a visibly filled form
    // can never be submitted as empty.
    const formData = new FormData(event.currentTarget);
    const normalizedEmail = String(formData.get("email") ?? email).trim().toLowerCase();
    const submittedPassword = String(formData.get("password") ?? password);
    const submittedMfaCode = toEnglishDigits(String(formData.get("code") ?? mfaCode))
      .replace(/\D/g, "")
      .slice(0, 6);

    if (authMode !== "login") {
      const recoveryEmail = normalizedEmail;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail)) {
        setError("فرمت ایمیل واردشده صحیح نیست.");
        return;
      }
      if (authMode === "recover-request") {
        setLoading(true); setError("");
        try {
          const response = await fetch("/api/admin/auth/password-recovery", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "request", email: recoveryEmail }) });
          const data = await response.json().catch(() => null) as LoginResponse | null;
          if (!response.ok) throw new Error(data?.message || GENERIC_ERROR);
          setEmail(recoveryEmail); setAuthMode("recover-reset");
        } catch (caught) { setError(caught instanceof Error ? caught.message : GENERIC_ERROR); }
        finally { setLoading(false); }
        return;
      }
      const code = toEnglishDigits(String(formData.get("recovery-code") ?? recoveryCode)).replace(/\D/g, "").slice(0, 6);
      const nextPassword = String(formData.get("recovery-password") ?? recoveryPassword);
      const nextConfirm = String(formData.get("recovery-confirm") ?? recoveryConfirm);
      if (!/^\d{6}$/.test(code)) { setError("کد بازیابی باید ۶ رقم باشد."); return; }
      if (nextPassword.length < 8 || nextPassword.normalize("NFKC") !== nextConfirm.normalize("NFKC")) { setError("رمز جدید باید حداقل ۸ کاراکتر باشد و تکرار آن یکسان باشد."); return; }
      setLoading(true); setError("");
      try {
        const response = await fetch("/api/admin/auth/password-recovery", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "reset", email: recoveryEmail, code, password: nextPassword, confirmPassword: nextConfirm }) });
        const data = await response.json().catch(() => null) as LoginResponse | null;
        if (!response.ok) throw new Error(data?.message || GENERIC_ERROR);
        setAuthMode("login"); setRecoveryCode(""); setRecoveryPassword(""); setRecoveryConfirm(""); setPassword(""); setError(""); setNotice("رمز عبور بازنشانی شد. اکنون با رمز جدید وارد شوید.");
      } catch (caught) { setError(caught instanceof Error ? caught.message : GENERIC_ERROR); }
      finally { setLoading(false); }
      return;
    }

    if (!isMfaStep && (!normalizedEmail || !submittedPassword)) {
      setError("لطفاً ایمیل و رمز عبور را وارد کنید.");
      return;
    }
    if (!isMfaStep && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("فرمت ایمیل واردشده صحیح نیست.");
      return;
    }
    if (isMfaStep && mfaSecondsLeft === 0) {
      setError(
        mfaChallengeSecondsLeft > 0
          ? "کد تأیید منقضی شده است. ارسال مجدد کد را بزنید."
          : "مهلت تأیید دومرحله‌ای تمام شده است. دوباره وارد شوید.",
      );
      return;
    }
    if (isMfaStep && !/^\d{6}$/.test(submittedMfaCode)) {
      setError("کد تأیید باید ۶ رقم باشد.");
      return;
    }

    if (isMfaStep) {
      setMfaCode(submittedMfaCode);
    } else {
      setEmail(normalizedEmail);
      setPassword(submittedPassword);
    }
    setLoading(true);
    setError("");

    try {
      const endpoint = window.location.pathname.replace(/\/+$/, "");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify(
          isMfaStep
            ? { challengeId, code: submittedMfaCode }
            : {
                email: normalizedEmail,
                password: submittedPassword,
                ...(new URLSearchParams(window.location.search).get("otp-email-test") === "1"
                  ? { otpEmailTest: true }
                  : {}),
              },
        ),
      });
      const data = (await response.json().catch(() => null)) as LoginResponse | null;

      if (!response.ok) throw new Error(data?.message || GENERIC_ERROR);

      if (data?.mfaRequired && data.challengeId) {
        const now = Date.now();
        const expiresIn = Math.max(1, Number(data.expiresIn) || 300);
        const resendIn = Math.max(1, Number(data.resendIn) || 60);
        const challengeExpiresIn = Math.max(
          expiresIn,
          Number(data.challengeExpiresIn) || 15 * 60,
        );
        const expiresAt = now + expiresIn * 1_000;
        const resendAt = now + resendIn * 1_000;
        const challengeExpiresAt = now + challengeExpiresIn * 1_000;
        setEmail(normalizedEmail);
        setChallengeId(data.challengeId);
        setPassword("");
        setMfaExpiresAt(expiresAt);
        setMfaResendAt(resendAt);
        setMfaChallengeExpiresAt(challengeExpiresAt);
        setClock(now);
        savePendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY, {
          email: normalizedEmail,
          challengeId: data.challengeId,
          expiresAt,
          resendAt,
          challengeExpiresAt,
        });
        if (data.otpEmailTestBatchSent) {
          setNotice("۱۲ نسخه آزمایشی OTP با همین کد ارسال شد.");
        }
        return;
      }

      clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      window.location.replace(data?.redirectTo || "/admin");
    } catch (caught) {
      const timedOut = caught instanceof DOMException && caught.name === "TimeoutError";
      setError(
        timedOut
          ? "پاسخی از سرور دریافت نشد. اتصال و تنظیمات سرور را بررسی کنید."
          : caught instanceof Error
            ? caught.message
            : GENERIC_ERROR,
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className={styles.surface}>
      <section className={styles.card} aria-labelledby="admin-login-title">
        <div className={styles.logoWrap}>
          <Image
            src="/icons/ravaj2.svg"
            alt="لوگوی رواج"
            width={80}
            height={80}
            priority
            unoptimized
          />
        </div>

        <header className={styles.header}>
          <h1 id="admin-login-title">
            {isMfaStep ? "تأیید ورود" : authMode === "recover-request" ? "بازیابی رمز ادمین" : authMode === "recover-reset" ? "تنظیم رمز جدید" : "ورود به پنل مدیریت"}
          </h1>
          {isMfaStep ? (
            <p id={descriptionId}>
              کد ۶ رقمی ارسال‌شده به <span dir="ltr">{maskedEmail}</span> را وارد کنید.
            </p>
          ) : authMode !== "login" ? <p id={descriptionId}>کد بازیابی به ایمیل ادمین ارسال می‌شود. کد فقط ۱۰ دقیقه اعتبار دارد.</p> : null}
        </header>

        <form
          className={styles.form}
          onSubmit={submit}
          aria-describedby={isMfaStep ? descriptionId : undefined}
          aria-busy={loading}
          noValidate
        >
          {isMfaStep ? (
            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="admin-mfa">کد تأیید</label>
                <span className={styles.timer} dir="ltr" aria-label={`${mfaSecondsLeft} ثانیه باقی مانده`}>
                  {formatCountdown(mfaSecondsLeft)}
                </span>
              </div>
              <div className={styles.inputShell} data-invalid={Boolean(error) || undefined}>
                <KeyRound aria-hidden="true" />
                <input
                  id="admin-mfa"
                  name="code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => {
                    setMfaCode(toEnglishDigits(e.target.value).replace(/\D/g, "").slice(0, 6));
                    clearError();
                  }}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? errorId : undefined}
                  className={styles.codeInput}
                  autoFocus
                />
              </div>
              <div className={styles.resendRow}>
                <span>
                  {mfaChallengeSecondsLeft === 0
                    ? "مهلت تأیید تمام شده است."
                    : mfaSecondsLeft === 0
                      ? "کد منقضی شده؛ کد جدید بگیرید."
                      : "کد را دریافت نکردید؟"}
                </span>
                <button
                  type="button"
                  className={styles.resendButton}
                  onClick={resendMfaCode}
                  disabled={
                    loading
                    || resending
                    || mfaChallengeSecondsLeft === 0
                    || mfaResendSecondsLeft > 0
                  }
                >
                  {resending
                    ? "در حال ارسال…"
                    : mfaChallengeSecondsLeft === 0
                      ? "ورود دوباره لازم است"
                      : mfaResendSecondsLeft > 0
                        ? `ارسال مجدد تا ${formatCountdown(mfaResendSecondsLeft)}`
                        : "ارسال مجدد کد"}
                </button>
              </div>
            </div>
          ) : authMode === "login" ? (
            <>
              <div className={styles.field}>
                <label htmlFor="admin-email">ایمیل</label>
                <div className={styles.inputShell} data-invalid={Boolean(error) || undefined}>
                  <Mail aria-hidden="true" />
                  <input
                    id="admin-email"
                    name="email"
                    dir="ltr"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    spellCheck={false}
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      clearError();
                    }}
                    placeholder="name@company.com"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                    autoFocus
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="admin-password">رمز عبور</label>
                <div className={styles.inputShell} data-invalid={Boolean(error) || undefined}>
                  <input
                    id="admin-password"
                    name="password"
                    dir="rtl"
                    className={styles.passwordInput}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      clearError();
                    }}
                    placeholder="رمز عبور خود را وارد کنید"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                  />
                  <button
                    type="button"
                    className={styles.visibilityButton}
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className={styles.field}><label htmlFor="recovery-email">ایمیل ادمین</label><div className={styles.inputShell} data-invalid={Boolean(error) || undefined}><Mail aria-hidden="true" /><input id="recovery-email" name="email" dir="ltr" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); clearError(); }} autoFocus /></div></div>
              {authMode === "recover-reset" ? <><div className={styles.field}><label htmlFor="recovery-code">کد بازیابی</label><div className={styles.inputShell}><KeyRound aria-hidden="true" /><input id="recovery-code" name="recovery-code" dir="ltr" inputMode="numeric" maxLength={6} value={recoveryCode} onChange={(event) => setRecoveryCode(toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, 6))} /></div></div><div className={styles.field}><label htmlFor="recovery-password">رمز جدید</label><div className={styles.inputShell}><input id="recovery-password" name="recovery-password" dir="rtl" className={styles.passwordInput} type="password" autoComplete="new-password" value={recoveryPassword} onChange={(event) => setRecoveryPassword(event.target.value)} placeholder="رمز عبور جدید را وارد کنید" /></div></div><div className={styles.field}><label htmlFor="recovery-confirm">تکرار رمز جدید</label><div className={styles.inputShell}><input id="recovery-confirm" name="recovery-confirm" dir="rtl" className={styles.passwordInput} type="password" autoComplete="new-password" value={recoveryConfirm} onChange={(event) => setRecoveryConfirm(event.target.value)} placeholder="رمز عبور جدید را دوباره وارد کنید" /></div></div></> : null}
            </>
          )}

          {error ? (
            <p id={errorId} className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          {notice ? <p className={styles.notice} role="status">{notice}</p> : null}

          <button
            type="submit"
            className={styles.submitButton}
            disabled={loading || (isMfaStep && mfaSecondsLeft === 0)}
          >
            {loading ? <LoaderCircle className={styles.spinner} aria-hidden="true" /> : null}
            <span>{loading ? "در حال بررسی…" : isMfaStep ? "تأیید و ورود" : authMode === "recover-request" ? "ارسال کد بازیابی" : authMode === "recover-reset" ? "ثبت رمز جدید" : "ورود"}</span>
          </button>

          {isMfaStep ? (
            <button type="button" className={styles.backButton} onClick={resetChallenge}>
              <ArrowRight aria-hidden="true" />
              <span>بازگشت</span>
            </button>
          ) : null}
          {authMode === "login" ? <button type="button" className={styles.auxButton} onClick={openRecovery}><span>رمز عبور را فراموش کرده‌اید؟</span></button> : <button type="button" className={styles.backButton} onClick={() => { setAuthMode("login"); setError(""); }}><ArrowRight aria-hidden="true" /><span>بازگشت به ورود</span></button>}
        </form>
      </section>
    </main>
  );
}
