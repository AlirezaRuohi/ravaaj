"use client";

import { type FormEvent, useEffect, useId, useMemo, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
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
  redirectTo?: string;
};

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
  const [mfaExpiresAt, setMfaExpiresAt] = useState<number | null>(null);
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    const pending = readPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
    if (!pending?.challengeId || secondsUntil(pending.expiresAt) === 0) {
      if (pending) clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      return;
    }

    queueMicrotask(() => {
      setEmail(pending.email);
      setChallengeId(pending.challengeId ?? "");
      setMfaExpiresAt(pending.expiresAt);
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
  const isMfaStep = Boolean(challengeId);
  const maskedEmail = useMemo(() => maskEmail(email), [email]);

  function clearError() {
    if (error) setError("");
  }

  function resetChallenge() {
    clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
    setChallengeId("");
    setMfaCode("");
    setMfaExpiresAt(null);
    setPassword("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!isMfaStep && (!normalizedEmail || !password)) {
      setError("لطفاً ایمیل و رمز عبور را وارد کنید.");
      return;
    }
    if (!isMfaStep && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("فرمت ایمیل واردشده صحیح نیست.");
      return;
    }
    if (isMfaStep && mfaSecondsLeft === 0) {
      clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      setError("کد تأیید منقضی شده است. دوباره وارد شوید.");
      return;
    }
    if (isMfaStep && !/^\d{6}$/.test(mfaCode)) {
      setError("کد تأیید باید ۶ رقم باشد.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const endpoint = `${window.location.pathname.replace(/\/+$/, "")}/session`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify(
          isMfaStep
            ? { challengeId, code: mfaCode }
            : { email: normalizedEmail, password },
        ),
      });
      const data = (await response.json().catch(() => null)) as LoginResponse | null;

      if (!response.ok) throw new Error(data?.message || GENERIC_ERROR);

      if (data?.mfaRequired && data.challengeId) {
        const now = Date.now();
        const expiresIn = Math.max(60, Number(data.expiresIn) || 300);
        const expiresAt = now + expiresIn * 1_000;
        setEmail(normalizedEmail);
        setChallengeId(data.challengeId);
        setPassword("");
        setMfaExpiresAt(expiresAt);
        setClock(now);
        savePendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY, {
          email: normalizedEmail,
          challengeId: data.challengeId,
          expiresAt,
          resendAt: expiresAt,
        });
        return;
      }

      clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      window.location.replace(data?.redirectTo || "/admin");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : GENERIC_ERROR);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className={styles.surface}>
      <div className={styles.glow} aria-hidden="true" />
      <section className={styles.card} aria-labelledby="admin-login-title">
        <aside className={styles.brandPanel} aria-label="رواج">
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">ر</span>
            <span className={styles.brandName}>رواج</span>
          </div>

          <div className={styles.brandCopy}>
            <span className={styles.eyebrow}>فضای مدیریت</span>
            <h2>کنترل امن، تصمیم دقیق</h2>
            <p>دسترسی این بخش فقط برای اعضای مجاز تیم فعال است.</p>
          </div>

          <div className={styles.secureLabel}>
            <ShieldCheck aria-hidden="true" />
            <span>دسترسی محافظت‌شده</span>
          </div>
        </aside>

        <div className={styles.formPanel}>
          <div className={styles.mobileBrand} aria-hidden="true">
            <span className={styles.mobileBrandMark}>ر</span>
            <span>رواج</span>
          </div>

          <header className={styles.header}>
            <span className={styles.stepIcon} aria-hidden="true">
              {isMfaStep ? <KeyRound /> : <LockKeyhole />}
            </span>
            <div>
              <h1 id="admin-login-title">
                {isMfaStep ? "تأیید هویت" : "ورود به پنل"}
              </h1>
              <p id={descriptionId}>
                {isMfaStep
                  ? `کد ۶ رقمی ارسال‌شده به ${maskedEmail} را وارد کنید.`
                  : "ایمیل و رمز عبور سازمانی خود را وارد کنید."}
              </p>
            </div>
          </header>

          <form
            className={styles.form}
            onSubmit={submit}
            aria-describedby={descriptionId}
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
              </div>
            ) : (
              <>
                <div className={styles.field}>
                  <label htmlFor="admin-email">ایمیل</label>
                  <div className={styles.inputShell} data-invalid={Boolean(error) || undefined}>
                    <Mail aria-hidden="true" />
                    <input
                      id="admin-email"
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
                    <LockKeyhole aria-hidden="true" />
                    <input
                      id="admin-password"
                      dir="ltr"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        clearError();
                      }}
                      placeholder="رمز عبور"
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
            )}

            <div className={styles.messageSlot}>
              {error ? (
                <p id={errorId} className={styles.error} role="alert">
                  {error}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading || (isMfaStep && mfaSecondsLeft === 0)}
            >
              {loading ? <LoaderCircle className={styles.spinner} aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
              <span>{loading ? "در حال بررسی…" : isMfaStep ? "تأیید و ورود" : "ورود"}</span>
            </button>

            {isMfaStep ? (
              <button type="button" className={styles.backButton} onClick={resetChallenge}>
                <ArrowRight aria-hidden="true" />
                <span>بازگشت به مرحله قبل</span>
              </button>
            ) : null}
          </form>
        </div>
      </section>
    </main>
  );
}
