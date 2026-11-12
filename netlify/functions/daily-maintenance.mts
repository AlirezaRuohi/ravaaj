declare const Netlify: { env: { get(name: string): string | undefined } };

function env(name: string) {
  return Netlify.env.get(name) ?? process.env[name]?.trim() ?? "";
}

export const config = {
  // Preserve the former Vercel schedule: 02:23 UTC every day.
  schedule: "23 2 * * *",
} as const;

export default async () => {
  const secret = env("CRON_SECRET");
  const baseUrl = env("DEPLOY_URL") || env("URL") || env("NEXT_PUBLIC_SITE_URL");
  if (!secret || !baseUrl) {
    throw new Error("Daily maintenance requires CRON_SECRET and the Netlify deploy URL.");
  }
  const endpoint = new URL("/api/cron/daily-maintenance", baseUrl);
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    throw new Error(`Daily maintenance endpoint returned HTTP ${response.status}.`);
  }
};
