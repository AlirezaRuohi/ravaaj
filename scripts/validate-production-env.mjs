const required = [
  ["DATABASE_URL", 12],
  ["DIRECT_URL", 12],
  ["REDIS_URL", 12],
  ["SESSION_SECRET", 32],
  ["BLOB_READ_WRITE_TOKEN", 20],
  ["SMS_IR_API_KEY", 8],
  // Vercel invokes the configured daily cron on every production deployment;
  // without this secret lifecycle closing/refunds never run.
  ["CRON_SECRET", 24],
];

const valueOf = (name) => process.env[name]?.trim() ?? "";
const enabled = (name) => valueOf(name).toLowerCase() === "true";
const errors = required.flatMap(([name, minLength]) => {
  const value = valueOf(name);
  return value.length >= minLength ? [] : [`${name} is missing or shorter than ${minLength} characters`];
});
const warnings = [];

const configuredSiteUrl = valueOf("NEXT_PUBLIC_SITE_URL").replace(/\/+$/, "");
if (configuredSiteUrl && configuredSiteUrl !== "https://rawag.ir") {
  errors.push("NEXT_PUBLIC_SITE_URL must be https://rawag.ir when it is configured");
} else if (!configuredSiteUrl) {
  warnings.push("NEXT_PUBLIC_SITE_URL is not configured; the application fallback https://rawag.ir will be used");
}

const resendApiKey = valueOf("RESEND_API_KEY");
const emailOtpFrom = valueOf("EMAIL_OTP_FROM");
const contactNotificationTo = valueOf("CONTACT_NOTIFICATION_TO");
const emailAddressPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const emailLoginRequired = enabled("EMAIL_LOGIN_ENABLED");
const newsletterRequired = enabled("NEWSLETTER_EMAIL_ENABLED");
const contactEmailRequired = enabled("CONTACT_EMAIL_ENABLED");
const emailDeliveryRequired = emailLoginRequired || newsletterRequired || contactEmailRequired;
const emailDeliveryPartiallyConfigured = Boolean(resendApiKey || emailOtpFrom);

if (emailDeliveryRequired || emailDeliveryPartiallyConfigured) {
  if (resendApiKey.length < 8) {
    errors.push("RESEND_API_KEY must be at least 8 characters when email delivery is enabled");
  }
  if (!emailAddressPattern.test(emailOtpFrom)) {
    errors.push("EMAIL_OTP_FROM must contain a verified sender email when email delivery is enabled");
  }
} else {
  warnings.push("Resend is disabled; email OTP/newsletter delivery stays hidden while SMS login remains available");
}

if (contactEmailRequired) {
  if (!emailAddressPattern.test(contactNotificationTo)) {
    errors.push("CONTACT_NOTIFICATION_TO must be a valid inbox when contact email delivery is enabled");
  }
} else {
  if (contactNotificationTo) warnings.push("CONTACT_NOTIFICATION_TO is configured but CONTACT_EMAIL_ENABLED is false; the inbox will not be used");
  warnings.push("Contact email notifications are disabled; contact messages are still persisted in the database");
}

if (warnings.length) {
  console.warn(`Production environment warnings:\n- ${warnings.join("\n- ")}`);
}

if (errors.length) {
  console.error(`Production environment validation failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
