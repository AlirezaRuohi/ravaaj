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

function isE2eEmailLoginFixtureEnabled() {
  return process.env.NODE_ENV !== "production"
    && envFlag("AUTH_E2E_EMAIL_LOGIN_ENABLED", false);
}

/**
 * Login by email is enabled as soon as Resend is configured, unless it is
 * explicitly disabled with EMAIL_LOGIN_ENABLED=false.
 *
 * Browser E2E tests may opt into the email UI while running the development
 * server. The fixture flag is ignored in production and does not configure or
 * bypass the real delivery provider.
 */
export function isEmailLoginEnabled() {
  if (isE2eEmailLoginFixtureEnabled()) return true;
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
