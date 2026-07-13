const required = [
  ["DATABASE_URL", 12],
  ["DIRECT_URL", 12],
  ["REDIS_URL", 12],
  ["SESSION_SECRET", 32],
  ["BLOB_READ_WRITE_TOKEN", 20],
  ["SMS_IR_API_KEY", 8],
];

const valueOf = (name) => process.env[name]?.trim() ?? "";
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

const cronSecret = valueOf("CRON_SECRET");
if (cronSecret && cronSecret.length < 24) {
  errors.push("CRON_SECRET must be at least 24 characters when it is configured");
} else if (!cronSecret) {
  warnings.push("CRON_SECRET is not configured; the daily maintenance endpoint will stay disabled (401)");
}

const resendApiKey = valueOf("RESEND_API_KEY");
const emailOtpFrom = valueOf("EMAIL_OTP_FROM");
const contactNotificationTo = valueOf("CONTACT_NOTIFICATION_TO");
const emailDeliveryConfigured = Boolean(resendApiKey || emailOtpFrom);
const emailAddressPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

if (emailDeliveryConfigured) {
  if (resendApiKey.length < 8) {
    errors.push("RESEND_API_KEY must be at least 8 characters when email delivery is enabled");
  }
  if (!emailAddressPattern.test(emailOtpFrom)) {
    errors.push("EMAIL_OTP_FROM must contain a verified sender email when email delivery is enabled");
  }
} else {
  warnings.push("Resend email delivery is not configured; email OTP will be hidden and SMS login will remain available");
}

if (contactNotificationTo) {
  if (!emailAddressPattern.test(contactNotificationTo)) {
    errors.push("CONTACT_NOTIFICATION_TO must be a valid email address when it is configured");
  }
  if (!resendApiKey || !emailOtpFrom) {
    errors.push("CONTACT_NOTIFICATION_TO requires RESEND_API_KEY and EMAIL_OTP_FROM");
  }
} else {
  warnings.push("CONTACT_NOTIFICATION_TO is not configured; contact messages will still be stored but no notification email will be sent");
}

if (warnings.length) {
  console.warn(`Production environment warnings:\n- ${warnings.join("\n- ")}`);
}

if (errors.length) {
  console.error(`Production environment validation failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
