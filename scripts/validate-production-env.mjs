const required = [
  ["DATABASE_URL", 12],
  ["DIRECT_URL", 12],
  ["REDIS_URL", 12],
  ["SESSION_SECRET", 32],
  ["CRON_SECRET", 24],
  ["BLOB_READ_WRITE_TOKEN", 20],
  ["SMS_IR_API_KEY", 8],
  ["RESEND_API_KEY", 8],
  ["EMAIL_OTP_FROM", 6],
  ["CONTACT_NOTIFICATION_TO", 6],
];

const errors = required.flatMap(([name, minLength]) => {
  const value = process.env[name]?.trim() ?? "";
  return value.length >= minLength ? [] : [`${name} is missing or shorter than ${minLength} characters`];
});
if (process.env.NEXT_PUBLIC_SITE_URL !== "https://rawag.ir") {
  errors.push("NEXT_PUBLIC_SITE_URL must be exactly https://rawag.ir");
}
if (!(process.env.EMAIL_OTP_FROM ?? "").includes("@")) errors.push("EMAIL_OTP_FROM must contain a verified sender email");
if (!(process.env.CONTACT_NOTIFICATION_TO ?? "").includes("@")) errors.push("CONTACT_NOTIFICATION_TO must be an email address");
if (errors.length) {
  console.error(`Production environment validation failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
