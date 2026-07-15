import { NextRequest } from "next/server";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { getCurrentWeeklyPeriod, type WeeklyPeriod } from "@/lib/data/weekly-period";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CardItem = {
  title: string;
  type: "product" | "idea" | "campaign";
  likes: number;
  views: number;
  comments: number;
};

type WeeklyCardPayload = {
  topThree: CardItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  shareCount: number;
  period: WeeklyPeriod;
};

function escapeXml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeCount(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 0;
  return Math.min(Math.floor(number), 999_999_999);
}

function cleanText(value: unknown, maxLength: number) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function normalizeType(value: unknown): CardItem["type"] {
  if (value === "idea" || value === "campaign") return value;
  return "product";
}

function normalizeItem(value: unknown): CardItem | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const title = cleanText(source.title, 54);
  if (!title) return null;

  return {
    title,
    type: normalizeType(source.type),
    likes: normalizeCount(source.likes),
    views: normalizeCount(source.views),
    comments: normalizeCount(source.comments),
  };
}

function normalizePeriod(value: unknown): WeeklyPeriod {
  const fallback = getCurrentWeeklyPeriod();
  if (!value || typeof value !== "object") return fallback;
  const source = value as Record<string, unknown>;
  const key = cleanText(source.key, 10);
  const label = cleanText(source.label, 32);
  const dateRange = cleanText(source.dateRange, 64);

  return {
    key: /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : fallback.key,
    label: label || fallback.label,
    dateRange: dateRange || fallback.dateRange,
  };
}

function normalizePayload(body: unknown): WeeklyCardPayload {
  const source = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const topThree = Array.isArray(source.topThree)
    ? source.topThree.map(normalizeItem).filter((item): item is CardItem => Boolean(item)).slice(0, 3)
    : [];

  return {
    topThree,
    totalLikes: normalizeCount(source.totalLikes),
    productCount: normalizeCount(source.productCount),
    ideaCount: normalizeCount(source.ideaCount),
    campaignCount: normalizeCount(source.campaignCount),
    shareCount: normalizeCount(source.shareCount),
    period: normalizePeriod(source.period),
  };
}

function fa(value: number) {
  return value.toLocaleString("fa-IR");
}

function itemTypeLabel(type: CardItem["type"]) {
  if (type === "idea") return "ایده";
  if (type === "campaign") return "همراهی";
  return "محصول";
}

function winnerCard(item: CardItem | undefined, rank: number, y: number) {
  if (!item) {
    return `
      <rect x="92" y="${y}" width="736" height="164" rx="30" fill="#FFFFFF" stroke="#EDE9FE" stroke-width="2"/>
      <text x="460" y="${y + 94}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="26" font-weight="700" fill="#94A3B8">هنوز کشف دیگری برای این رتبه ثبت نشده است</text>`;
  }

  const title = escapeXml(item.title);
  const type = escapeXml(itemTypeLabel(item.type));
  const stats = escapeXml(`${fa(item.likes)} پسند  •  ${fa(item.views)} بازدید  •  ${fa(item.comments)} نظر`);
  const rankFill = rank === 1 ? "#F59E0B" : rank === 2 ? "#7C3AED" : "#10B981";

  return `
    <rect x="92" y="${y}" width="736" height="164" rx="30" fill="#FFFFFF" stroke="#EDE9FE" stroke-width="2"/>
    <circle cx="754" cy="${y + 82}" r="42" fill="${rankFill}"/>
    <text x="754" y="${y + 95}" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="34" font-weight="900" fill="#FFFFFF">${fa(rank)}</text>
    <rect x="118" y="${y + 30}" width="112" height="40" rx="20" fill="#F5F3FF"/>
    <text x="174" y="${y + 57}" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="20" font-weight="800" fill="#6D28D9">${type}</text>
    <text x="690" y="${y + 69}" text-anchor="end" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="30" font-weight="900" fill="#0F172A">${title}</text>
    <text x="690" y="${y + 121}" text-anchor="end" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="20" font-weight="600" fill="#64748B">${stats}</text>`;
}

function statBox(x: number, label: string, value: number, fill: string, text: string) {
  return `
    <rect x="${x}" y="342" width="168" height="112" rx="26" fill="${fill}"/>
    <text x="${x + 84}" y="385" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="19" font-weight="700" fill="#64748B">${escapeXml(label)}</text>
    <text x="${x + 84}" y="429" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="31" font-weight="900" fill="${text}">${fa(value)}</text>`;
}

function makeWeeklyCardSvg(payload: WeeklyCardPayload) {
  const periodLabel = escapeXml(`${payload.period.label} • ${payload.period.dateRange}`);
  const shareText = payload.shareCount > 0
    ? escapeXml(`${fa(payload.shareCount)} بار اشتراک‌گذاری ثبت‌شده`)
    : escapeXml("هنوز اشتراکی برای این هفته ثبت نشده است");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="920" height="1180" viewBox="0 0 920 1180" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="40" y1="20" x2="880" y2="1160" gradientUnits="userSpaceOnUse">
      <stop stop-color="#F5F3FF"/>
      <stop offset="0.48" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="#FFF7ED"/>
    </linearGradient>
    <filter id="shadow" x="36" y="30" width="848" height="1120" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feDropShadow dx="0" dy="24" stdDeviation="30" flood-color="#4C1D95" flood-opacity="0.13"/>
    </filter>
  </defs>
  <rect width="920" height="1180" rx="54" fill="url(#bg)"/>
  <circle cx="108" cy="118" r="96" fill="#7C3AED" fill-opacity="0.08"/>
  <circle cx="824" cy="1050" r="128" fill="#F59E0B" fill-opacity="0.10"/>
  <g filter="url(#shadow)">
    <rect x="56" y="54" width="808" height="1068" rx="46" fill="#FFFFFF" fill-opacity="0.92"/>
    <rect x="57" y="55" width="806" height="1066" rx="45" stroke="#DDD6FE" stroke-width="2"/>
  </g>

  <rect x="362" y="92" width="196" height="54" rx="27" fill="#6D28D9"/>
  <text x="460" y="128" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="25" font-weight="900" fill="#FFFFFF">رواج</text>
  <text x="460" y="218" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="48" font-weight="900" fill="#0F172A">کشف‌های واقعی این هفته</text>
  <text x="460" y="272" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="24" font-weight="700" fill="#6D28D9">${periodLabel}</text>

  ${statBox(92, "پسند", payload.totalLikes, "#FFF1F2", "#E11D48")}
  ${statBox(276, "محصول", payload.productCount, "#F5F3FF", "#6D28D9")}
  ${statBox(460, "ایده", payload.ideaCount, "#ECFDF5", "#059669")}
  ${statBox(644, "همراهی", payload.campaignCount, "#FFFBEB", "#D97706")}

  ${winnerCard(payload.topThree[0], 1, 492)}
  ${winnerCard(payload.topThree[1], 2, 674)}
  ${winnerCard(payload.topThree[2], 3, 856)}

  <rect x="164" y="1048" width="592" height="50" rx="25" fill="#F5F3FF"/>
  <text x="460" y="1081" text-anchor="middle" direction="rtl" unicode-bidi="plaintext" font-family="Tahoma, Arial, sans-serif" font-size="20" font-weight="800" fill="#6D28D9">${shareText}</text>
  <text x="460" y="1142" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="22" font-weight="800" fill="#475569">rawag.ir/weekly-discovery</text>
</svg>`;
}

async function svgToPng(svg: string): Promise<Buffer | null> {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  } catch (error) {
    console.error("Weekly card PNG rendering failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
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

  const body = await request.json().catch(() => ({}));
  const payload = normalizePayload(body);
  const svg = makeWeeklyCardSvg(payload);
  const png = await svgToPng(svg);

  if (png) {
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'inline; filename="ravaj-weekly-card.png"',
        "Cache-Control": "no-store",
        "X-Weekly-Card-Format": "png",
      },
    });
  }

  // SVG هم یک تصویر استاندارد و قابل دانلود است. کلاینت پسوند و MIME واقعی را
  // از پاسخ می‌خواند تا فایل خراب با پسوند PNG ساخته نشود.
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": 'inline; filename="ravaj-weekly-card.svg"',
      "Cache-Control": "no-store",
      "X-Weekly-Card-Format": "svg",
    },
  });
}
