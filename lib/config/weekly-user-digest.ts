export function isWeeklyUserDigestEnabled(env: Record<string, string | undefined> = process.env) {
  const value = String(env.WEEKLY_USER_DIGEST_ENABLED ?? "").trim().toLowerCase();
  return ["1", "true", "yes", "on"].includes(value);
}
