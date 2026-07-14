function envFlag(name: string, defaultValue: boolean) {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return defaultValue;
  return raw === "true" || raw === "1" || raw === "yes" || raw === "on";
}

export function isEmailDeliveryConfigured() {
  return Boolean(
    process.env.RESEND_API_KEY?.trim()
    && process.env.EMAIL_OTP_FROM?.trim(),
  );
}

/**
 * Login by email is enabled as soon as Resend is configured, unless it is
 * explicitly disabled with EMAIL_LOGIN_ENABLED=false.
 */
export function isEmailLoginEnabled() {
  return isEmailDeliveryConfigured() && envFlag("EMAIL_LOGIN_ENABLED", true);
}

/**
 * Linking or changing an email on an already authenticated account only needs
 * a working email delivery provider. It is intentionally independent from the
 * public login feature flag.
 */
export function isAccountEmailVerificationEnabled() {
  return isEmailDeliveryConfigured();
}

export function isContactEmailEnabled() {
  return envFlag("CONTACT_EMAIL_ENABLED", false)
    && isEmailDeliveryConfigured()
    && Boolean(process.env.CONTACT_NOTIFICATION_TO?.trim());
}

export function isNewsletterEmailEnabled() {
  return envFlag("NEWSLETTER_EMAIL_ENABLED", false)
    && isEmailDeliveryConfigured();
}
