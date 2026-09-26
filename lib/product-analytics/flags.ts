type EnvLike = Record<string, string | undefined>;

function explicitFlag(value: string | undefined) {
  const normalized = String(value ?? "").trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return null;
}

function rolloutDefault(env: EnvLike) {
  return String(env.VERCEL_ENV ?? "").trim().toLowerCase() !== "production";
}

export function productAnalyticsIngestionEnabled(env: EnvLike = process.env) {
  return explicitFlag(env.PRODUCT_ANALYTICS_INGESTION_ENABLED) ?? rolloutDefault(env);
}

export function productAnalyticsAdminEnabled(env: EnvLike = process.env) {
  return explicitFlag(env.PRODUCT_ANALYTICS_ADMIN_ENABLED) ?? rolloutDefault(env);
}
