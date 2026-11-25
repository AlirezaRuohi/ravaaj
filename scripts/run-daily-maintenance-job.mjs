import { pathToFileURL } from "node:url";

export async function runDailyMaintenanceJob({
  origin,
  secret,
  fetcher = fetch,
}) {
  let url;
  try {
    url = new URL(origin ?? "");
  } catch {
    return { ok: false, status: "invalid-origin" };
  }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    return { ok: false, status: "invalid-origin" };
  }
  const token = secret?.trim();
  if (!token || /[\r\n]/.test(token)) return { ok: false, status: "missing-or-invalid-secret" };

  let response;
  try {
    response = await fetcher(new URL("/api/cron/daily-maintenance", url), {
      method: "GET",
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(65_000),
    });
  } catch {
    return { ok: false, status: "request-failed" };
  }

  if (response.status === 202) return { ok: false, status: "already-running" };
  if (response.status !== 200) return { ok: false, status: `http-${response.status}` };
  const body = await response.json().catch(() => null);
  if (body?.ok === true && body.skipped === false && body.status === "healthy") {
    return { ok: true, status: "healthy" };
  }
  if (body?.status === "partial" || body?.status === "budget-limited") {
    return { ok: false, status: body.status };
  }
  return { ok: false, status: "unconfirmed" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runDailyMaintenanceJob({
    origin: process.env.RAVAAJ_CRON_ORIGIN,
    secret: process.env.CRON_SECRET,
  });
  console.log(`[daily maintenance] ${result.status}`);
  process.exitCode = result.ok ? 0 : 1;
}
