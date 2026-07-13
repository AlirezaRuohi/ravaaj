export function isEmailDeliveryConfigured() {
  return Boolean(
    process.env.RESEND_API_KEY?.trim()
    && process.env.EMAIL_OTP_FROM?.trim(),
  );
}

export function isEmailLoginEnabled() {
  return process.env.EMAIL_LOGIN_ENABLED?.trim().toLowerCase() === "true"
    && isEmailDeliveryConfigured();
}

export function isContactEmailEnabled() {
  return process.env.CONTACT_EMAIL_ENABLED?.trim().toLowerCase() === "true"
    && isEmailDeliveryConfigured()
    && Boolean(process.env.CONTACT_NOTIFICATION_TO?.trim());
}

export function isNewsletterEmailEnabled() {
  return process.env.NEWSLETTER_EMAIL_ENABLED?.trim().toLowerCase() === "true"
    && isEmailDeliveryConfigured();
}
