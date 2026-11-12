declare const Netlify: { env: { get(name: string): string | undefined } };

function env(name: string) {
  return Netlify.env.get(name) ?? process.env[name]?.trim() ?? "";
}

export const config = {
  // The readiness check requires a successful incoming sweep within two hours.
  schedule: "17 * * * *",
} as const;

export default async () => {
  const secret = env("CRON_SECRET");
  const baseUrl = env("DEPLOY_URL") || env("URL") || env("NEXT_PUBLIC_SITE_URL");
  if (!secret || !baseUrl) {
    throw new Error("Incoming media sweep requires CRON_SECRET and the Netlify deploy URL.");
  }
  const endpoint = new URL("/api/cron/incoming-media-sweep", baseUrl);
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${secret}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) {
    throw new Error(`Incoming media sweep endpoint returned HTTP ${response.status}.`);
  }
};
