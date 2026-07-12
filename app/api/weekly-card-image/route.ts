import { NextRequest } from "next/server";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeXml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeSharePosition(value: unknown) {
  const pos = Number(value);
  return Number.isFinite(pos) && pos > 0 ? Math.floor(pos) : null;
}

function makeWeeklyCardSvg(sharePosition: number | null) {
  const rank = sharePosition ? `رتبه ${sharePosition.toLocaleString("fa-IR")}` : "کشف هفتگی";
  const title = escapeXml("جعبه کشف هفتگی رواج");
  const subtitle = escapeXml("محصول‌ها، نیازها و همراهی‌های منتخب این هفته");
  const rankText = escapeXml(rank);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="920" height="1180" viewBox="0 0 920 1180" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="920" y2="1180" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FFF7ED"/>
      <stop offset="0.48" stop-color="#FEF3C7"/>
      <stop offset="1" stop-color="#FFE4E6"/>
    </linearGradient>
    <filter id="shadow" x="64" y="86" width="792" height="1016" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="26" stdDeviation="34" flood-color="#9A3412" flood-opacity="0.16"/>
    </filter>
  </defs>
  <rect width="920" height="1180" rx="56" fill="url(#bg)"/>
  <g filter="url(#shadow)">
    <rect x="96" y="118" width="728" height="900" rx="48" fill="white" fill-opacity="0.88"/>
    <rect x="124" y="146" width="672" height="844" rx="40" stroke="#FED7AA" stroke-width="2"/>
  </g>
  <circle cx="708" cy="250" r="74" fill="#FB923C" fill-opacity="0.18"/>
  <circle cx="218" cy="796" r="116" fill="#F43F5E" fill-opacity="0.10"/>
  <circle cx="250" cy="302" r="42" fill="#F97316"/>
  <text x="460" y="360" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="54" font-weight="800" fill="#7C2D12">${title}</text>
  <text x="460" y="430" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="28" font-weight="500" fill="#9A3412">${subtitle}</text>
  <rect x="282" y="510" width="356" height="108" rx="54" fill="#EA580C"/>
  <text x="460" y="578" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="40" font-weight="800" fill="white">${rankText}</text>
  <rect x="184" y="700" width="552" height="150" rx="34" fill="#FFF7ED" stroke="#FED7AA" stroke-width="2"/>
  <text x="460" y="770" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="28" font-weight="700" fill="#7C2D12">برای دیدن آیتم‌های واقعی وارد رواج شوید</text>
  <text x="460" y="824" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="22" fill="#9A3412">rawag.ir</text>
  <text x="460" y="940" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="20" fill="#B45309">این کارت بدون مرورگر headless تولید می‌شود و برای Vercel آماده است.</text>
</svg>`;
}

async function svgToPng(svg: string): Promise<Buffer | null> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(svg)).png().toBuffer();
  } catch (error) {
    console.warn("Weekly card: sharp SVG rendering skipped:", error instanceof Error ? error.message : error);
    return null;
  }
}

export async function POST(request: NextRequest) {
  const limit = await consumeRateLimit({ namespace: "weekly-card-image", identifier: getClientIp(request), limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await request.json().catch(() => ({}));
  const svg = makeWeeklyCardSvg(normalizeSharePosition(body?.sharePosition));
  const png = await svgToPng(svg);

  if (png) {
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'inline; filename="ravaj-weekly-card.png"',
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": 'inline; filename="ravaj-weekly-card.svg"',
      "Cache-Control": "no-store",
    },
  });
}
