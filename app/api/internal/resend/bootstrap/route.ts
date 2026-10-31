import { NextResponse } from "next/server";
import crypto from "node:crypto";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function safeEqual(received: string | null, expected: string) {
  if (!received) return false;
  const left = Buffer.from(received);
  const right = Buffer.from(expected);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

async function resendRequest(path: string, apiKey: string, init?: RequestInit) {
  const response = await fetch(`https://api.resend.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
  return { ok: response.ok, status: response.status, payload };
}

function rows(payload: Record<string, unknown> | null) {
  return Array.isArray(payload?.data) ? payload.data as Record<string, unknown>[] : [];
}

async function bootstrap(receivedToken: string | null) {
  const token = process.env.RESEND_BOOTSTRAP_TOKEN?.trim();
  if (process.env.VERCEL_ENV !== "preview" || !token || !safeEqual(receivedToken, token)) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return NextResponse.json({ ok: false, error: "RESEND_API_KEY is missing" }, { status: 503 });

  const [domainsResult, inboxesResult] = await Promise.all([
    resendRequest("/domains?limit=100", apiKey),
    resendRequest("/inboxes?limit=100", apiKey),
  ]);

  if (!domainsResult.ok) {
    return NextResponse.json({
      ok: false,
      stage: "list-domains",
      status: domainsResult.status,
      providerError: domainsResult.payload,
      inboxListStatus: inboxesResult.status,
    }, { status: 502 });
  }

  const domain = rows(domainsResult.payload).find((item) => String(item.name ?? item.domain ?? "").toLowerCase() === "ravaaj.ir") ?? null;
  const existingInbox = inboxesResult.ok
    ? rows(inboxesResult.payload).find((item) => String(item.email_address ?? item.emailAddress ?? "").toLowerCase() === "support@ravaaj.ir") ?? null
    : null;

  let inboxResult: { ok: boolean; status: number; payload: Record<string, unknown> | null } | null = null;
  if (!existingInbox && inboxesResult.ok) {
    inboxResult = await resendRequest("/inboxes", apiKey, {
      method: "POST",
      body: JSON.stringify({
        email_address: "support@ravaaj.ir",
        name: "Ravaaj Support",
        from_name: "پشتیبانی رواج",
      }),
    });
  }

  const inbox = existingInbox
    ? { ok: true, status: 200, payload: { data: existingInbox } }
    : inboxResult;

  const records = Array.isArray(domain?.records)
    ? (domain.records as Record<string, unknown>[]).map((record) => ({
        record: record.record ?? null,
        name: record.name ?? null,
        type: record.type ?? null,
        value: record.value ?? null,
        status: record.status ?? null,
        ttl: record.ttl ?? null,
        priority: record.priority ?? null,
      }))
    : [];

  return NextResponse.json({
    ok: Boolean(domain),
    apiKeyAccepted: true,
    domain: domain ? {
      id: domain.id ?? null,
      name: domain.name ?? domain.domain ?? null,
      status: domain.status ?? null,
      records,
    } : null,
    inboxListStatus: inboxesResult.status,
    inboxListError: inboxesResult.ok ? null : inboxesResult.payload,
    inbox: inbox?.ok ? inbox.payload : null,
    inboxCreateStatus: inboxResult?.status ?? null,
    inboxCreateError: inboxResult && !inboxResult.ok ? inboxResult.payload : null,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  return bootstrap(new URL(request.url).searchParams.get("token"));
}

export async function POST(request: Request) {
  return bootstrap(request.headers.get("x-resend-bootstrap-token"));
}
