const required = [
  ["DATABASE_URL", 12],
  ["DIRECT_URL", 12],
  ["REDIS_URL", 12],
  ["SESSION_SECRET", 32],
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

const mediaStorageProvider = valueOf("MEDIA_STORAGE_PROVIDER") || "vercel-blob";
if (mediaStorageProvider === "supabase-storage") {
  const supabaseUrl = valueOf("SUPABASE_URL") || valueOf("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseSecretKey = valueOf("SUPABASE_SECRET_KEY") || valueOf("SUPABASE_SERVICE_ROLE_KEY");
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl)) {
    errors.push("SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL must be a valid Supabase project URL");
  }
  if (supabaseSecretKey.length < 20) {
    errors.push("SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is required for server-side Storage access");
  }
  if (!valueOf("SUPABASE_MEDIA_PUBLIC_BUCKET")) {
    errors.push("SUPABASE_MEDIA_PUBLIC_BUCKET is required when MEDIA_STORAGE_PROVIDER=supabase-storage");
  }
  if (!valueOf("SUPABASE_MEDIA_PRIVATE_BUCKET")) {
    errors.push("SUPABASE_MEDIA_PRIVATE_BUCKET is required when MEDIA_STORAGE_PROVIDER=supabase-storage");
  }
} else if (mediaStorageProvider === "vercel-blob") {
  const privateBlobToken = valueOf("BLOB_PRIVATE_READ_WRITE_TOKEN");
  const privateBlobStoreId = valueOf("BLOB_PRIVATE_STORE_ID");
  const privateBlobWebhookPublicKey = valueOf("BLOB_PRIVATE_WEBHOOK_PUBLIC_KEY");
  if (privateBlobToken.length < 20 && privateBlobStoreId.length < 8) {
    errors.push(
      "Private Blob is not configured: set BLOB_PRIVATE_STORE_ID for OIDC or BLOB_PRIVATE_READ_WRITE_TOKEN for legacy token auth",
    );
  }
  if (privateBlobWebhookPublicKey.length < 32) {
    errors.push(
      "BLOB_PRIVATE_WEBHOOK_PUBLIC_KEY is missing or too short; presigned upload callbacks cannot be verified",
    );
  }

  const publicBlobToken = valueOf("BLOB_PUBLIC_READ_WRITE_TOKEN") || valueOf("BLOB_READ_WRITE_TOKEN");
  const publicBlobStoreId = valueOf("BLOB_PUBLIC_STORE_ID");
  if (publicBlobToken.length < 20 && publicBlobStoreId.length < 8) {
    errors.push(
      "Public Blob is not configured: set BLOB_PUBLIC_READ_WRITE_TOKEN (or BLOB_READ_WRITE_TOKEN) or BLOB_PUBLIC_STORE_ID",
    );
  }
} else {
  errors.push("MEDIA_STORAGE_PROVIDER must be supabase-storage or vercel-blob in Production");
}
const vercelNativeVideo = valueOf("VERCEL") === "1";
if (valueOf("MEDIA_VIDEO_UPLOADS_ENABLED").toLowerCase() === "true") {
  if (!vercelNativeVideo && valueOf("MEDIA_VIDEO_WORKER_ENABLED").toLowerCase() !== "true") {
    errors.push("MEDIA_VIDEO_UPLOADS_ENABLED=true requires a deployed worker and MEDIA_VIDEO_WORKER_ENABLED=true outside Vercel-native deployments");
  }
}


const configuredSiteUrl = valueOf("NEXT_PUBLIC_SITE_URL").replace(/\/+$/, "");
const allowedProductionSiteUrls = new Set([
  "https://www.ravaaj.ir",
  "https://famous-zabaione-2e0d31.netlify.app",
]);
if (configuredSiteUrl && !allowedProductionSiteUrls.has(configuredSiteUrl)) {
  errors.push("NEXT_PUBLIC_SITE_URL must be the Netlify site URL during migration or https://www.ravaaj.ir after domain cutover");
} else if (!configuredSiteUrl) {
  warnings.push("NEXT_PUBLIC_SITE_URL is not configured; the application fallback https://www.ravaaj.ir will be used");
}

const adminLoginPath = valueOf("ADMIN_LOGIN_PATH").replace(/\/+$/, "");
const adminLoginSegments = adminLoginPath.split("/").filter(Boolean);
const reservedAdminLoginWords = new Set(["admin", "login", "auth", "api", "system"]);
if (
  adminLoginPath.length < 18 ||
  !/^(\/[a-z0-9][a-z0-9-]{1,62}){2,4}$/.test(adminLoginPath) ||
  adminLoginSegments.some((segment) => reservedAdminLoginWords.has(segment))
) {
  errors.push(
    "ADMIN_LOGIN_PATH must be a unique private path with 2-4 lowercase segments and at least 18 characters; avoid admin, login, auth, api, and system",
  );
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
}

if (contactEmailRequired) {
  if (!emailAddressPattern.test(contactNotificationTo)) {
    errors.push("CONTACT_NOTIFICATION_TO must be a valid inbox when contact email delivery is enabled");
  }
}

const rawagPlusSalesEnabled = enabled("RAWAG_PLUS_SALES_ENABLED");
const rawagPlusGiftEnabled = enabled("RAWAG_PLUS_GIFT_ENABLED");
if (rawagPlusGiftEnabled) {
  const giftKey = valueOf("RAWAG_PLUS_GIFT_CAMPAIGN_KEY");
  const giftStart = new Date(valueOf("RAWAG_PLUS_GIFT_CAMPAIGN_START"));
  const giftEnd = new Date(valueOf("RAWAG_PLUS_GIFT_CAMPAIGN_END"));
  const giftDays = Number(valueOf("RAWAG_PLUS_GIFT_DAYS") || "30");
  if (giftKey.length < 3) errors.push("RAWAG_PLUS_GIFT_CAMPAIGN_KEY must be configured when gift is enabled");
  if (Number.isNaN(giftStart.getTime()) || Number.isNaN(giftEnd.getTime()) || giftStart >= giftEnd) {
    errors.push("Rawag Plus gift campaign start/end must be valid and start before end");
  }
  if (!Number.isInteger(giftDays) || giftDays <= 0 || giftDays > 365) {
    errors.push("RAWAG_PLUS_GIFT_DAYS must be an integer between 1 and 365");
  }
}
if (rawagPlusSalesEnabled) {
  warnings.push("RAWAG_PLUS_SALES_ENABLED=true: database price/catalog must pass rawag-plus:preflight:production before rollout");
}

if (warnings.length) {
  console.warn(`Production environment warnings:\n- ${warnings.join("\n- ")}`);
}

if (errors.length) {
  console.error(`Production environment validation failed:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
