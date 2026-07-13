export async function register() {
  // Next.js این فایل را یک‌بار هنگام آغاز هر Runtime بارگذاری می‌کند.
}

const SENSITIVE_KEY = /authorization|cookie|token|secret|password|api[-_]?key|merchant/i;

function safeMessage(error: unknown) {
  return (error instanceof Error ? error.message : String(error)).slice(0, 1000);
}

function safeContext(value: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 30)
      .map(([key, item]) => [
        key,
        SENSITIVE_KEY.test(key) ? "[redacted]" : String(item ?? "").slice(0, 300),
      ]),
  );
}

async function fingerprint(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 24)
    .toUpperCase();
}

export async function onRequestError(
  error: unknown,
  request: { path?: string; method?: string },
  context: { routePath?: string; routerKind?: string; routeType?: string; renderSource?: string },
) {
  const scope = "next:request";
  const message = safeMessage(error);
  const details = safeContext({
    path: request.path ?? context.routePath ?? "unknown",
    method: request.method ?? "unknown",
    routerKind: context.routerKind ?? "unknown",
    routeType: context.routeType ?? "unknown",
    renderSource: context.renderSource ?? "unknown",
  });
  console.error(`[${scope}]`, message);

  const webhook = process.env.OPS_ALERT_WEBHOOK_URL?.trim();
  if (!webhook) return;
  await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: "rawag",
      scope,
      message,
      details,
      fingerprint: await fingerprint(`${scope}\u001f${message}`),
      occurredAt: new Date().toISOString(),
    }),
  }).catch(() => undefined);
}
