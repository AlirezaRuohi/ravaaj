import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_FETCH_TIMEOUT_MS = 8_000;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]);

function configuredHost(value: string | undefined) {
  if (!value?.trim()) return "";
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isAllowedMediaHost(hostname: string, request: NextRequest) {
  const host = hostname.toLowerCase();
  if (host === request.nextUrl.hostname.toLowerCase()) return true;
  if (host === "rawag.ir" || host === "www.rawag.ir") return true;
  if (host.endsWith(".public.blob.vercel-storage.com")) return true;
  if (host.endsWith(".supabase.co") || host.endsWith(".supabase.in")) return true;

  const configuredHosts = [
    configuredHost(process.env.NEXT_PUBLIC_APP_URL),
    configuredHost(process.env.APP_URL),
    configuredHost(process.env.NEXT_PUBLIC_SUPABASE_URL),
    configuredHost(process.env.SUPABASE_URL),
  ].filter(Boolean);
  return configuredHosts.includes(host);
}

function parseAllowedImageUrl(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("url")?.trim() ?? "";
  if (!raw || raw.length > 2_000) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || url.port) return null;
    if (isIP(url.hostname) !== 0) return null;
    if (!isAllowedMediaHost(url.hostname, request)) return null;
    if (url.protocol === "http:" && url.hostname !== request.nextUrl.hostname) return null;
    return url;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const limit = await consumeRateLimit({
    namespace: "weekly-card-image-proxy",
    identifier: getClientIp(request),
    limit: 80,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const imageUrl = parseAllowedImageUrl(request);
  if (!imageUrl) {
    return NextResponse.json(
      { error: "آدرس تصویر برای کارت هفتگی مجاز نیست." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(imageUrl, {
      redirect: "manual",
      signal: controller.signal,
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif" },
    });
    if (!response.ok || response.status >= 300) {
      return NextResponse.json(
        { error: "دریافت تصویر کارت انجام نشد." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const contentType = (response.headers.get("content-type") ?? "")
      .split(";", 1)[0]
      .trim()
      .toLowerCase();
    if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
      return NextResponse.json(
        { error: "فرمت تصویر برای کارت هفتگی پشتیبانی نمی‌شود." },
        { status: 415, headers: { "Cache-Control": "no-store" } },
      );
    }

    const declaredLength = Number(response.headers.get("content-length") ?? 0);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "حجم تصویر برای کارت هفتگی بیش از حد مجاز است." },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }

    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "فایل تصویر کارت معتبر نیست." },
        { status: bytes.byteLength > MAX_IMAGE_BYTES ? 413 : 422, headers: { "Cache-Control": "no-store" } },
      );
    }

    return new Response(bytes, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "دریافت تصویر بیش از حد طول کشید." : "دریافت تصویر کارت انجام نشد." },
      { status: timedOut ? 504 : 502, headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  const limit = await consumeRateLimit({
    namespace: "weekly-card-image",
    identifier: getClientIp(request),
    limit: 20,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  // PNG کارت مستقیماً در مرورگر کاربر ساخته می‌شود. اجرای Chromium/Playwright
  // در تابع سرور Vercel به باینری مرورگر وابسته بود و در Production با 500 شکست می‌خورد.
  return NextResponse.json(
    {
      error: "ساخت تصویر کارت در مرورگر انجام می‌شود.",
      code: "WEEKLY_CARD_CLIENT_RENDER",
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
