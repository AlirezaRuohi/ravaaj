"use client";

import { RuntimeImage } from "@/components/media/RuntimeImage";
import { getCurrentWeeklyPeriod, type WeeklyPeriod } from "@/lib/data/weekly-period";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Box,
  CalendarDays,
  Download,
  Eye,
  Heart,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Rocket,
  Share2,
  ShoppingCart,
  TrendingUp,
  Trophy,
  Users,
  WalletCards,
} from "lucide-react";

/**
 * نسخه v90: دکمه ساخت کارت اشتراک از بخش بنر حذف شد
 * نام فایل در پروژه: جزئیات تغییر داده شده
 * مسیر پیشنهادی در Next.js:
 * app/weekly-discovery/page.tsx
 *
 * تصویر بنر:
 * public/images/weekly-box.png
 */

type ItemType = "product" | "idea" | "campaign";
type FilterType = "all" | ItemType;

type WeeklyItem = {
  id: number;
  type: ItemType;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  emoji: string;
  image: string;
  imageTone: string;
  href?: string;
};

const weeklyItems: WeeklyItem[] = [];

const filters: Array<{ key: FilterType; label: string; icon: LucideIcon }> = [
  { key: "all", label: "همه", icon: Trophy },
  { key: "product", label: "محصول", icon: Box },
  { key: "idea", label: "ایده", icon: Lightbulb },
  { key: "campaign", label: "کمپین", icon: Megaphone },
];

const typeMeta: Record<
  ItemType,
  {
    label: string;
    icon: LucideIcon;
    pill: string;
    soft: string;
  }
> = {
  product: {
    label: "محصول",
    icon: Box,
    pill: "border-violet-200 bg-violet-50 text-violet-700",
    soft: "bg-violet-50 text-violet-700",
  },
  idea: {
    label: "ایده",
    icon: Lightbulb,
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
    soft: "bg-emerald-50 text-emerald-700",
  },
  campaign: {
    label: "کمپین",
    icon: Megaphone,
    pill: "border-amber-200 bg-amber-50 text-amber-700",
    soft: "bg-amber-50 text-amber-700",
  },
};

const weeklyDiscoveryUrl = "https://rawag.ir/weekly-discovery";
const weeklyDiscoveryTitle = "جعبه کشف هفتگی رواج";
const weeklyDiscoveryDescription =
  "کشف‌های این هفته رواج؛ منتخب محصول‌ها، نیازها، ایده‌ها و کمپین‌هایی که این هفته بیشتر دیده شده‌اند و بیشترین واکنش کاربران را گرفته‌اند.";

function getWeeklyItemTypeLabel(type: ItemType) {
  if (type === "product") return "محصول";
  if (type === "idea") return "ایده";
  return "کمپین";
}

const weeklyDiscoveryJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${weeklyDiscoveryUrl}#webpage`,
      url: weeklyDiscoveryUrl,
      name: weeklyDiscoveryTitle,
      description: weeklyDiscoveryDescription,
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": "https://rawag.ir/#website",
        name: "رواج",
        url: "https://rawag.ir/",
      },
      mainEntity: {
        "@id": `${weeklyDiscoveryUrl}#weekly-ranking`,
      },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${weeklyDiscoveryUrl}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "رواج",
          item: "https://rawag.ir/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: weeklyDiscoveryTitle,
          item: weeklyDiscoveryUrl,
        },
      ],
    },
    {
      "@type": "CollectionPage",
      "@id": `${weeklyDiscoveryUrl}#weekly-ranking`,
      name: "کشف‌های این هفته رواج",
      description: weeklyDiscoveryDescription,
      inLanguage: "fa-IR",
      hasPart: {
        "@type": "ItemList",
        name: "جدول رقابت هفتگی رواج",
        numberOfItems: weeklyItems.length,
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        itemListElement: [...weeklyItems]
          .sort((a, b) => b.likes - a.likes)
          .map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "CreativeWork",
              name: item.title,
              description: item.description,
              image: `https://rawag.ir${item.image}`,
              genre: getWeeklyItemTypeLabel(item.type),
              creator: {
                "@type": item.type === "idea" ? "Person" : "Organization",
                name: item.creator,
              },
              interactionStatistic: [
                {
                  "@type": "InteractionCounter",
                  interactionType: { "@type": "LikeAction" },
                  userInteractionCount: item.likes,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: { "@type": "ViewAction" },
                  userInteractionCount: item.views,
                },
                {
                  "@type": "InteractionCounter",
                  interactionType: { "@type": "CommentAction" },
                  userInteractionCount: item.comments,
                },
              ],
            },
          })),
      },
    },
  ],
};

function toJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function compact(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

function getWeeklyItemHref(item: WeeklyItem) {
  if (item.href) return item.href; // لینکِ واقعیِ صفحهٔ جزئیات
  if (item.type === "product") return "/products";
  if (item.type === "idea") return "/needs";
  return "/hamrahi";
}

type WeeklyCardCanvasPayload = {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
  period: WeeklyPeriod;
};

const WEEKLY_CARD_WIDTH = 920;
const WEEKLY_CARD_HEIGHT = 1180;
const WEEKLY_CARD_SCALE = 2;
const WEEKLY_CARD_RENDER_TIMEOUT_MS = 15_000;
const WEEKLY_CARD_IMAGE_TIMEOUT_MS = 5_000;
const WEEKLY_CARD_FONT = 'Tahoma, "Segoe UI", "Noto Sans Arabic", Arial, sans-serif';

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  return new Promise<T>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      (value) => {
        window.clearTimeout(timeout);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("خواندن تصویر کارت انجام نشد."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("خواندن تصویر کارت انجام نشد."));
    reader.readAsDataURL(blob);
  });
}

function isCaptureImageType(contentType: string) {
  return /^(image\/(?:png|jpe?g|webp|gif|avif))(?:;|$)/i.test(contentType);
}

async function fetchCaptureImage(source: string) {
  const resolved = new URL(source, window.location.href);
  const isSameOrigin = resolved.origin === window.location.origin;
  const requestUrl = isSameOrigin
    ? resolved.toString()
    : `/api/weekly-card-image?url=${encodeURIComponent(resolved.toString())}`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), WEEKLY_CARD_IMAGE_TIMEOUT_MS);

  try {
    const response = await fetch(requestUrl, {
      credentials: isSameOrigin ? "include" : "same-origin",
      cache: "force-cache",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Image request failed: ${response.status}`);

    const contentType = response.headers.get("content-type") ?? "";
    if (!isCaptureImageType(contentType)) {
      throw new Error("Unsupported capture image type.");
    }
    return response.blob();
  } finally {
    window.clearTimeout(timeout);
  }
}

async function safeImageDataUrl(source: string) {
  if (!source) return null;
  if (/^data:image\/(?:png|jpe?g|webp|gif|avif)(?:;|,)/i.test(source)) return source;

  try {
    if (source.startsWith("blob:")) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), WEEKLY_CARD_IMAGE_TIMEOUT_MS);
      try {
        const response = await fetch(source, { signal: controller.signal });
        if (!response.ok) return null;
        const type = response.headers.get("content-type") ?? "";
        if (!isCaptureImageType(type)) return null;
        return await blobToDataUrl(await response.blob());
      } finally {
        window.clearTimeout(timeout);
      }
    }
    return await blobToDataUrl(await fetchCaptureImage(source));
  } catch {
    return null;
  }
}

async function loadSafeCanvasImage(source: string) {
  const dataUrl = await safeImageDataUrl(source);
  if (!dataUrl) return null;

  try {
    return await withTimeout(
      new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.decoding = "async";
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("بارگذاری تصویر کارت انجام نشد."));
        image.src = dataUrl;
      }),
      WEEKLY_CARD_IMAGE_TIMEOUT_MS,
      "بارگذاری یکی از تصاویر کارت بیش از حد طول کشید.",
    );
  } catch {
    return null;
  }
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1,
) {
  const safeRadius = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + safeRadius, y);
  context.arcTo(x + width, y, x + width, y + height, safeRadius);
  context.arcTo(x + width, y + height, x, y + height, safeRadius);
  context.arcTo(x, y + height, x, y, safeRadius);
  context.arcTo(x, y, x + width, y, safeRadius);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = lineWidth;
    context.stroke();
  }
}

function setWeeklyCardFont(
  context: CanvasRenderingContext2D,
  size: number,
  weight: number | string,
) {
  context.font = `${weight} ${size}px ${WEEKLY_CARD_FONT}`;
}

function fitCanvasText(
  context: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
) {
  if (context.measureText(value).width <= maxWidth) return value;
  let shortened = value;
  while (shortened.length > 1 && context.measureText(`${shortened}…`).width > maxWidth) {
    shortened = shortened.slice(0, -1).trimEnd();
  }
  return `${shortened}…`;
}

function drawCenteredText(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  color: string,
) {
  context.fillStyle = color;
  context.textAlign = "center";
  context.fillText(value, x, y);
}

function drawRightText(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  color: string,
  maxWidth: number,
) {
  context.fillStyle = color;
  context.textAlign = "right";
  context.fillText(fitCanvasText(context, value, maxWidth), x, y);
}

function drawCoverImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fallbackLabel: string,
) {
  context.save();
  drawRoundedRect(context, x, y, width, height, radius, "#F5F3FF", "#EDE9FE", 1.5);
  context.clip();

  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const drawWidth = image.naturalWidth * scale;
    const drawHeight = image.naturalHeight * scale;
    const drawX = x + (width - drawWidth) / 2;
    const drawY = y + (height - drawHeight) / 2;
    context.drawImage(image, drawX, drawY, drawWidth, drawHeight);
  } else {
    const gradient = context.createLinearGradient(x, y, x + width, y + height);
    gradient.addColorStop(0, "#F5F3FF");
    gradient.addColorStop(1, "#FFF7ED");
    context.fillStyle = gradient;
    context.fillRect(x, y, width, height);
    setWeeklyCardFont(context, Math.min(width, height) * 0.18, 900);
    drawCenteredText(context, fallbackLabel, x + width / 2, y + height / 2 + 10, "#7C3AED");
  }
  context.restore();
}

function drawWeeklyStat(
  context: CanvasRenderingContext2D,
  x: number,
  label: string,
  value: number,
  fill: string,
  color: string,
) {
  drawRoundedRect(context, x, 330, 168, 112, 26, fill);
  setWeeklyCardFont(context, 18, 700);
  drawCenteredText(context, label, x + 84, 372, "#64748B");
  setWeeklyCardFont(context, 31, 900);
  drawCenteredText(context, fa(value), x + 84, 418, color);
}

function drawFirstWinner(
  context: CanvasRenderingContext2D,
  item: WeeklyItem | undefined,
  image: HTMLImageElement | null,
) {
  const y = 470;
  drawRoundedRect(context, 92, y, 736, 252, 32, "#FFFFFF", "#EDE9FE", 2);
  if (!item) {
    setWeeklyCardFont(context, 24, 800);
    drawCenteredText(context, "هنوز موردی برای رتبه اول ثبت نشده است", 460, y + 135, "#94A3B8");
    return;
  }

  drawCoverImage(context, image, 116, y + 34, 178, 178, 30, getWeeklyItemTypeLabel(item.type));
  context.beginPath();
  context.arc(205, y + 218, 28, 0, Math.PI * 2);
  context.fillStyle = "#F59E0B";
  context.fill();
  setWeeklyCardFont(context, 24, 900);
  drawCenteredText(context, "۱", 205, y + 227, "#FFFFFF");

  drawRoundedRect(context, 650, y + 32, 132, 40, 20, "#FFF7ED");
  setWeeklyCardFont(context, 17, 900);
  drawCenteredText(context, "رتبه اول هفته", 716, y + 59, "#B45309");

  drawRoundedRect(context, 520, y + 32, 112, 40, 20, "#F5F3FF");
  setWeeklyCardFont(context, 17, 900);
  drawCenteredText(context, getWeeklyItemTypeLabel(item.type), 576, y + 59, "#6D28D9");

  setWeeklyCardFont(context, 31, 900);
  drawRightText(context, item.title, 786, y + 116, "#0F172A", 450);
  setWeeklyCardFont(context, 17, 800);
  drawRightText(context, item.creator || "رواج", 786, y + 150, "#94A3B8", 430);
  setWeeklyCardFont(context, 17, 700);
  drawRightText(context, item.description || "", 786, y + 187, "#64748B", 450);

  const metrics = [
    ["پسند", item.likes, "#E11D48"],
    ["بازدید", item.views, "#6D28D9"],
    ["نظر", item.comments, "#059669"],
  ] as const;
  metrics.forEach(([label, value, color], index) => {
    const x = 360 + index * 142;
    drawRoundedRect(context, x, y + 204, 128, 34, 17, "#F8FAFC");
    setWeeklyCardFont(context, 14, 900);
    drawCenteredText(context, `${fa(value)} ${label}`, x + 64, y + 227, color);
  });
}

function drawCompactWinner(
  context: CanvasRenderingContext2D,
  item: WeeklyItem | undefined,
  image: HTMLImageElement | null,
  rank: number,
  x: number,
  accent: string,
) {
  const y = 744;
  const width = 356;
  drawRoundedRect(context, x, y, width, 238, 28, "#FFFFFF", "#EDE9FE", 2);
  if (!item) {
    setWeeklyCardFont(context, 19, 800);
    drawCenteredText(context, "هنوز موردی ثبت نشده است", x + width / 2, y + 126, "#94A3B8");
    return;
  }

  drawCoverImage(context, image, x + 22, y + 24, 108, 108, 22, getWeeklyItemTypeLabel(item.type));
  context.beginPath();
  context.arc(x + 76, y + 137, 23, 0, Math.PI * 2);
  context.fillStyle = accent;
  context.fill();
  setWeeklyCardFont(context, 20, 900);
  drawCenteredText(context, fa(rank), x + 76, y + 145, "#FFFFFF");

  drawRoundedRect(context, x + 220, y + 24, 108, 34, 17, "#F5F3FF");
  setWeeklyCardFont(context, 14, 900);
  drawCenteredText(context, getWeeklyItemTypeLabel(item.type), x + 274, y + 47, "#6D28D9");

  setWeeklyCardFont(context, 21, 900);
  drawRightText(context, item.title, x + 328, y + 94, "#0F172A", 180);
  setWeeklyCardFont(context, 14, 800);
  drawRightText(context, item.creator || "رواج", x + 328, y + 121, "#94A3B8", 180);

  drawRoundedRect(context, x + 22, y + 166, 312, 48, 20, "#F8FAFC");
  setWeeklyCardFont(context, 14, 900);
  drawCenteredText(
    context,
    `${fa(item.likes)} پسند  •  ${fa(item.views)} بازدید  •  ${fa(item.comments)} نظر`,
    x + 178,
    y + 197,
    "#475569",
  );
}

function canvasToPngBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("ساخت فایل PNG انجام نشد."));
      }, "image/png", 0.96);
    } catch (error) {
      reject(error instanceof Error ? error : new Error("ساخت فایل PNG انجام نشد."));
    }
  });
}

async function renderWeeklyCardCanvas(payload: WeeklyCardCanvasPayload) {
  return withTimeout(
    (async () => {
      if ("fonts" in document) {
        await withTimeout(
          document.fonts.ready.then(() => undefined).catch(() => undefined),
          2_500,
          "",
        ).catch(() => undefined);
      }

      const images = await Promise.all(
        payload.topThree.slice(0, 3).map((item) => loadSafeCanvasImage(item.image)),
      );

      const canvas = document.createElement("canvas");
      canvas.width = WEEKLY_CARD_WIDTH * WEEKLY_CARD_SCALE;
      canvas.height = WEEKLY_CARD_HEIGHT * WEEKLY_CARD_SCALE;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("مرورگر امکان ساخت تصویر را ندارد.");

      context.scale(WEEKLY_CARD_SCALE, WEEKLY_CARD_SCALE);
      context.direction = "rtl";
      context.textBaseline = "alphabetic";

      const background = context.createLinearGradient(40, 20, 880, 1160);
      background.addColorStop(0, "#F5F3FF");
      background.addColorStop(0.5, "#FFFFFF");
      background.addColorStop(1, "#FFF7ED");
      drawRoundedRect(context, 0, 0, WEEKLY_CARD_WIDTH, WEEKLY_CARD_HEIGHT, 54, background);

      context.beginPath();
      context.arc(108, 118, 96, 0, Math.PI * 2);
      context.fillStyle = "rgba(124,58,237,0.08)";
      context.fill();
      context.beginPath();
      context.arc(824, 1050, 128, 0, Math.PI * 2);
      context.fillStyle = "rgba(245,158,11,0.10)";
      context.fill();

      context.save();
      context.shadowColor = "rgba(76,29,149,0.13)";
      context.shadowBlur = 42;
      context.shadowOffsetY = 20;
      drawRoundedRect(context, 56, 54, 808, 1068, 46, "rgba(255,255,255,0.96)");
      context.restore();
      drawRoundedRect(context, 57, 55, 806, 1066, 45, "rgba(255,255,255,0)", "#DDD6FE", 2);

      drawRoundedRect(context, 362, 90, 196, 54, 27, "#6D28D9");
      setWeeklyCardFont(context, 25, 900);
      drawCenteredText(context, "رواج", 460, 127, "#FFFFFF");
      setWeeklyCardFont(context, 45, 900);
      drawCenteredText(context, "کشف‌های این هفته رواج", 460, 214, "#0F172A");
      setWeeklyCardFont(context, 21, 800);
      drawCenteredText(context, `${payload.period.label} • ${payload.period.dateRange}`, 460, 267, "#6D28D9");

      drawWeeklyStat(context, 92, "لایک کل", payload.totalLikes, "#FFF1F2", "#E11D48");
      drawWeeklyStat(context, 276, "محصول", payload.productCount, "#F5F3FF", "#6D28D9");
      drawWeeklyStat(context, 460, "ایده", payload.ideaCount, "#ECFDF5", "#059669");
      drawWeeklyStat(context, 644, "کمپین", payload.campaignCount, "#FFFBEB", "#D97706");

      drawFirstWinner(context, payload.topThree[0], images[0] ?? null);
      drawCompactWinner(context, payload.topThree[1], images[1] ?? null, 2, 92, "#7C3AED");
      drawCompactWinner(context, payload.topThree[2], images[2] ?? null, 3, 464, "#10B981");

      drawRoundedRect(context, 92, 1012, 736, 78, 30, "#FFF8E7", "#F5D569", 1.5);
      setWeeklyCardFont(context, 21, 900);
      drawCenteredText(
        context,
        `تو ${fa(payload.sharePosition)}مین نفری هستی که این کارت را به اشتراک می‌گذاری`,
        460,
        1061,
        "#0F172A",
      );

      context.direction = "ltr";
      setWeeklyCardFont(context, 20, 800);
      drawCenteredText(context, "rawag.ir/weekly-discovery", 460, 1142, "#475569");

      // هیچ منبع خارجی مستقیماً روی Canvas رسم نمی‌شود؛ همه تصاویر ابتدا به
      // data URL رستری تبدیل می‌شوند. بنابراین خروجی نباید tainted شود.
      const png = await canvasToPngBlob(canvas);
      const signature = new Uint8Array(await png.slice(0, 8).arrayBuffer());
      const isPng = [137, 80, 78, 71, 13, 10, 26, 10].every(
        (byte, index) => signature[index] === byte,
      );
      if (!isPng) throw new Error("فایل تصویر ساخته‌شده معتبر نیست.");
      return png;
    })(),
    WEEKLY_CARD_RENDER_TIMEOUT_MS,
    "ساخت تصویر بیش از حد طول کشید. دوباره تلاش کن.",
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}


export default function WeeklyDiscoveryPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [isExportMode, setIsExportMode] = useState(false);
  const [exportSharePosition, setExportSharePosition] = useState(1);
  const [realItems, setRealItems] = useState<WeeklyItem[]>([]);
  const [displayLimit, setDisplayLimit] = useState(10);
  const period = useMemo(() => getCurrentWeeklyPeriod(), []);

  useEffect(() => scheduleEffectTask(() => {
    const params = new URLSearchParams(window.location.search);
    setIsExportMode(params.get("export") === "weekly-card");
    // موقعیتِ اشتراک که route تصویر در URL گذاشته تا روی خروجی همان عدد بیفتد.
    const pos = Number(params.get("pos"));
    if (Number.isFinite(pos) && pos > 0) setExportSharePosition(Math.floor(pos));
  }), []);

  // داده‌ی واقعیِ پرمخاطب‌ترین‌های هفته؛ داده نمونه یا fallback نمایشی نداریم
  useEffect(() => {
    let active = true;
    fetch("/api/weekly-discovery")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const nextLimit = Number(d?.settings?.displayLimit);
        if (Number.isFinite(nextLimit) && nextLimit > 0) setDisplayLimit(Math.floor(nextLimit));
        setRealItems(Array.isArray(d.items) ? (d.items as WeeklyItem[]) : []);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const data = useMemo(() => realItems.slice(0, displayLimit), [realItems, displayLimit]);

  const ranked = useMemo(() => {
    return [...data]
      .filter((item) => activeFilter === "all" || item.type === activeFilter)
      .sort((a, b) => b.likes - a.likes);
  }, [activeFilter, data]);

  const allRanked = useMemo(() => {
    return [...data].sort((a, b) => b.likes - a.likes);
  }, [data]);

  const rankById = useMemo(() => {
    return new Map(allRanked.map((item, index) => [item.id, index + 1] as const));
  }, [allRanked]);

  const getGlobalRank = (item: WeeklyItem) => rankById.get(item.id) ?? 0;

  const topThree = ranked.slice(0, 3);
  const restItems = ranked.slice(3);
  const totalLikes = data.reduce((sum, item) => sum + item.likes, 0);
  const productCount = data.filter((item) => item.type === "product").length;
  const ideaCount = data.filter((item) => item.type === "idea").length;
  const campaignCount = data.filter((item) => item.type === "campaign").length;

  if (isExportMode) {
    return (
      <main dir="rtl" aria-label="خروجی کارت اشتراک جعبه کشف هفتگی" className="flex min-h-screen items-start justify-center bg-transparent p-0">
        {/* در حالتِ خروجیِ تصویر، هدر و فوترِ سایت (که از layout می‌آیند) نباید در
            اسکرین‌شاتِ کارت بیفتند؛ هدر چون sticky/top-0 است روی بالای کارت می‌نشست. */}
        <style
          dangerouslySetInnerHTML={{
            __html:
              "#site-header,footer{display:none!important}body{background:transparent!important}",
          }}
        />
        <div id="weekly-card-export-target" className="block w-[860px] min-w-[860px] max-w-none bg-transparent p-5">
          <SharePreview
            topThree={allRanked.slice(0, 3)}
            totalLikes={totalLikes}
            productCount={productCount}
            ideaCount={ideaCount}
            campaignCount={campaignCount}
            sharePosition={exportSharePosition}
            period={period}
            forExport
          />
        </div>
      </main>
    );
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(weeklyDiscoveryJsonLd) }}
      />
      <style jsx global>{`
        .ravaj-week-pill {
          animation: ravaj-week-pill-breathe 3.2s ease-in-out infinite;
        }

        .ravaj-week-pill::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 999px;
          background: linear-gradient(
            110deg,
            transparent 0%,
            transparent 30%,
            rgba(124, 58, 237, 0.14) 48%,
            transparent 68%,
            transparent 100%
          );
          transform: translateX(125%);
          animation: ravaj-week-pill-shine 4s ease-in-out infinite;
          pointer-events: none;
        }

        .ravaj-week-calendar {
          transform-origin: center;
          animation: ravaj-week-calendar-pop 2.6s ease-in-out infinite;
        }

        @keyframes ravaj-week-pill-breathe {
          0%,
          100% {
            transform: translateY(0) scale(1);
            box-shadow: 0 0 0 rgba(124, 58, 237, 0);
          }
          50% {
            transform: translateY(-1px) scale(1.025);
            box-shadow: 0 10px 24px rgba(124, 58, 237, 0.12);
          }
        }

        @keyframes ravaj-week-pill-shine {
          0%,
          45% {
            transform: translateX(125%);
          }
          70%,
          100% {
            transform: translateX(-125%);
          }
        }

        @keyframes ravaj-week-calendar-pop {
          0%,
          100% {
            transform: rotate(0deg) scale(1);
          }
          35% {
            transform: rotate(-8deg) scale(1.08);
          }
          62% {
            transform: rotate(6deg) scale(1.03);
          }
        }

        .weekly-line-clamp-1 {
          display: -webkit-box;
          -webkit-line-clamp: 1;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .weekly-line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .weekly-line-clamp-3 {
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-week-pill,
          .ravaj-week-pill::before,
          .ravaj-week-calendar {
            animation: none;
          }
        }
      `}</style>
    <main id="weekly-discovery-page" dir="rtl" aria-labelledby="weekly-discovery-title" aria-describedby="weekly-discovery-description" itemScope itemType="https://schema.org/CollectionPage" className="min-h-screen overflow-x-clip bg-[#f7f3fc] px-3 pb-14 pt-20 text-slate-950 md:px-6 md:pb-16 md:pt-20 lg:pt-24 xl:pt-10">
      <div className="mx-auto min-w-0 max-w-[1500px]">
        <HeroSection
          period={period}
          totalLikes={totalLikes}
          productCount={productCount}
          ideaCount={ideaCount}
          campaignCount={campaignCount}
        />

        <section id="weekly-ranking" aria-labelledby="weekly-ranking-title" itemScope itemType="https://schema.org/ItemList" className="mt-6 rounded-[30px] border border-[#e8e2ef] bg-white p-5 shadow-[0_16px_46px_rgba(90,64,130,0.05)] md:p-6">
          <div className="mb-10 flex flex-col gap-4 sm:mb-8 lg:mb-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="text-right">
              <h2 id="weekly-ranking-title" itemProp="name" className="inline-flex items-center gap-4 text-[30px] font-black tracking-[-0.045em] text-slate-950 md:text-[38px]">
                <Trophy className="h-7 w-7 text-violet-600 md:h-8 md:w-8" strokeWidth={2.3} />
                جدول رقابت هفتگی
              </h2>
              <p itemProp="description" className="mt-2 text-sm font-bold text-slate-500 md:text-[15px]">
                رتبه‌بندی بر اساس تعامل ثبت‌شده کاربران در هفته جاری.
              </p>
            </div>

            <div role="group" aria-label="فیلتر جدول رقابت هفتگی" className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              {filters.map((filter) => {
                const Icon = filter.icon;
                const isActive = activeFilter === filter.key;

                return (
                  <button
                    key={filter.key}
                    onClick={() => setActiveFilter(filter.key)}
                    aria-pressed={isActive}
                    className={cn(
                      "group relative inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border px-3 py-2 text-sm font-black transition-all duration-300 hover:-translate-y-0.5 sm:h-auto sm:w-auto sm:min-w-[94px] sm:rounded-[18px] sm:px-5 sm:py-3",
                      isActive
                        ? "border-[#7c3aed] bg-gradient-to-l from-[#5b21b6] to-[#7c3aed] text-white shadow-[0_14px_28px_rgba(124,58,237,0.22)] hover:shadow-[0_18px_34px_rgba(124,58,237,0.28)]"
                        : "border-slate-200 bg-white text-slate-600 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-violet-50 before:transition-all before:duration-500 hover:text-violet-700 hover:before:w-full"
                    )}
                  >
                    <Icon className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-110" />
                    <span className="relative z-10">{filter.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="xl:hidden">
            <div dir="rtl" className="grid items-start gap-5 pt-4 sm:pt-0">
              {topThree[0] && (
                <TopRankCard
                  item={topThree[0]}
                  rank={getGlobalRank(topThree[0])}
                  featured
                />
              )}

              <div className="grid items-stretch gap-4 md:grid-cols-2">
                {topThree.slice(1, 3).map((item) => (
                  <TopRankCard
                    key={item.id}
                    item={item}
                    rank={getGlobalRank(item)}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {restItems.map((item) => (
                <SmallRankCard key={item.id} item={item} rank={getGlobalRank(item)} />
              ))}
            </div>
          </div>

          <div className="hidden xl:block">
            <div dir="rtl" className="grid items-stretch gap-5 xl:grid-cols-[1.08fr_.96fr_.96fr]">
              {topThree.map((item, index) => (
                <TopRankCard
                  key={item.id}
                  item={item}
                  rank={getGlobalRank(item)}
                  featured={index === 0}
                />
              ))}
            </div>

            <div className="mt-5 grid items-stretch gap-4 xl:grid-cols-5 2xl:grid-cols-5">
              {restItems.map((item) => (
                <SmallRankCard key={item.id} item={item} rank={getGlobalRank(item)} />
              ))}
            </div>
          </div>
        </section>

        <WeeklyShareCardSection
          period={period}
          topThree={allRanked.slice(0, 3)}
          totalLikes={totalLikes}
          productCount={productCount}
          ideaCount={ideaCount}
          campaignCount={campaignCount}
        />
      </div>
    </main>
    </>
  );
}

function HeroSection({
  period,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
}: {
  period: WeeklyPeriod;
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
}) {
  return (
    <section
      dir="rtl"
      aria-labelledby="weekly-discovery-title"
      className="grid items-center gap-5 px-1 py-2 md:grid-cols-[minmax(0,0.98fr)_minmax(280px,0.78fr)] md:gap-3 md:px-2 lg:grid-cols-[minmax(0,0.98fr)_minmax(340px,0.82fr)] lg:gap-4 xl:min-h-[520px] xl:grid-cols-[minmax(0,0.92fr)_minmax(620px,1.08fr)] xl:gap-8"
    >
      <div dir="rtl" className="order-1 flex min-w-0 flex-col items-center justify-center text-center md:items-start md:text-right md:pl-1 xl:pl-4">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2.5 md:justify-start xl:mb-5 xl:gap-3">
          <span className="ravaj-week-pill relative isolate inline-flex items-center gap-2 overflow-hidden rounded-full border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-extrabold text-violet-700 xl:px-4 xl:text-sm">
            <CalendarDays className="ravaj-week-calendar relative z-10 h-4 w-4" />
            <span className="relative z-10">{period.label}</span>
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-500 shadow-sm xl:px-4 xl:text-sm">
            {period.dateRange}
          </span>
        </div>

        <h1 id="weekly-discovery-title" itemProp="headline" className="max-w-[720px] text-[38px] font-black leading-[1.12] tracking-[-0.05em] text-slate-950 sm:text-[46px] md:text-[44px] lg:text-[50px] xl:text-[74px]">
          جعبه کشف <span className="text-[#7c3aed]">هفتگی</span>
        </h1>

        <p id="weekly-discovery-description" itemProp="description" className="mt-3 max-w-[700px] text-base font-semibold leading-8 text-slate-600 sm:text-lg md:max-w-[520px] md:text-[16px] md:leading-8 lg:max-w-[560px] lg:text-[17px] lg:leading-8 xl:mt-4 xl:max-w-[760px] xl:text-[21px] xl:leading-9">
          منتخب محصول‌ها، ایده‌ها و کمپین‌ها بر اساس تعامل ثبت‌شده کاربران در هفته جاری.
        </p>

        <div className="mt-5 grid w-full gap-3 sm:flex sm:flex-wrap sm:justify-center md:justify-start xl:mt-7">
          <button
            type="button"
            onClick={() => document.getElementById("weekly-share-card")?.scrollIntoView({ behavior: "smooth", block: "center" })}
            className="group relative inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-[#5b21b6] via-[#7c3aed] to-[#4c1d95] bg-[length:180%_100%] px-5 py-3.5 text-sm font-black text-white shadow-[0_20px_40px_rgba(124,58,237,0.25)] transition-all duration-300 after:absolute after:inset-0 after:-translate-x-[120%] after:bg-[linear-gradient(110deg,transparent_0%,rgba(255,255,255,0.28)_45%,transparent_70%)] after:transition-transform after:duration-700 hover:-translate-y-0.5 hover:bg-[position:100%_0] hover:shadow-[0_24px_46px_rgba(124,58,237,0.32)] hover:after:translate-x-[120%] active:scale-[0.98] sm:w-auto md:px-4 md:py-3 xl:px-7 xl:py-4"
          >
            <Rocket className="relative z-10 h-4 w-4 origin-center transition-transform duration-500 ease-out group-hover:-rotate-45 group-hover:scale-110" />
            <span className="relative z-10">کارت منتخب‌های هفته</span>
          </button>
        </div>

        <HeroStatsStrip
          totalLikes={totalLikes}
          campaignCount={campaignCount}
          ideaCount={ideaCount}
          productCount={productCount}
        />
      </div>

      <div className="order-2 flex min-h-[280px] min-w-0 items-center justify-center overflow-hidden sm:min-h-[350px] md:min-h-[330px] lg:min-h-[390px] xl:min-h-[520px]">
        <RuntimeImage
          src="/images/weekly-box.png"
          alt="جعبه کشف هفتگی رواج؛ منتخب کشف‌های محبوب هفته"
          loading="eager"
          fetchPriority="high"
          className="h-auto w-full max-w-[540px] object-contain sm:max-w-[620px] md:max-w-[430px] lg:max-w-[560px] xl:max-w-[760px] 2xl:max-w-[800px]"
        />
      </div>
    </section>
  );
}

function HeroStatsStrip({
  totalLikes,
  campaignCount,
  ideaCount,
  productCount,
}: {
  totalLikes: number;
  campaignCount: number;
  ideaCount: number;
  productCount: number;
}) {
  return (
    <div className="mt-5 w-full max-w-[700px] overflow-hidden rounded-[26px] border border-slate-200 bg-white px-1.5 py-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.06)] sm:px-2 sm:py-2 md:max-w-[520px] lg:max-w-[560px] xl:mt-6 xl:max-w-[820px] xl:rounded-[28px]">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <HeroStatItem
          icon={Heart}
          value={fa(totalLikes)}
          label="لایک در این هفته"
          tone="rose"
          itemClassName="border-b border-slate-200 sm:border-l xl:border-b-0"
        />
        <HeroStatItem
          icon={Megaphone}
          value={fa(campaignCount)}
          label="کمپین در رقابت"
          tone="amber"
          itemClassName="border-b border-slate-200 xl:border-b-0 xl:border-l"
        />
        <HeroStatItem
          icon={Lightbulb}
          value={fa(ideaCount)}
          label="ایده در رقابت"
          tone="emerald"
          itemClassName="border-b border-slate-200 sm:border-b-0 sm:border-l xl:border-l"
        />
        <HeroStatItem
          icon={Box}
          value={fa(productCount)}
          label="محصول در رقابت"
          tone="violet"
        />
      </div>
    </div>
  );
}

function HeroStatItem({
  icon: Icon,
  value,
  label,
  tone,
  itemClassName,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
  tone: "rose" | "amber" | "emerald" | "violet";
  itemClassName?: string;
}) {
  const iconClass = {
    rose: "text-rose-500",
    amber: "text-amber-600",
    emerald: "text-emerald-500",
    violet: "text-violet-600",
  }[tone];

  return (
    <div className={cn("min-w-0 px-1 py-3 sm:px-1.5 xl:px-1.5", itemClassName)}>
      <div dir="rtl" className="flex min-w-0 items-center justify-start gap-2">
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center md:h-10 md:w-10 lg:h-9 lg:w-9 xl:h-10 xl:w-10", iconClass)}>
          <Icon className="h-5 w-5 md:h-6 md:w-6 lg:h-5 lg:w-5 xl:h-6 xl:w-6" strokeWidth={2.2} />
        </div>

        <div className="min-w-0 text-right">
          <div className="whitespace-nowrap text-[20px] font-black leading-none tracking-[-0.04em] text-slate-950 md:text-[22px] lg:text-[20px] xl:text-[21px] 2xl:text-[22px]">
            {value}
          </div>
          <div className="mt-1.5 whitespace-nowrap text-[10.5px] font-extrabold leading-none tracking-[-0.02em] text-slate-500 md:text-[11px] lg:text-[10.5px] xl:text-[11px] 2xl:text-[12px]">
            {label}
          </div>
        </div>
      </div>
    </div>
  );
}


function WeeklyItemImage({
  item,
  className,
  imageClassName,
  loading = "lazy",
  children,
}: {
  item: WeeklyItem;
  className?: string;
  imageClassName?: string;
  loading?: "lazy" | "eager";
  children?: ReactNode;
}) {
  return (
    <div
      role="img"
      aria-label={item.title}
      className={cn(
        "relative isolate flex items-center justify-center overflow-hidden bg-gradient-to-br",
        item.imageTone,
        className
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_16%,rgba(255,255,255,0.92),rgba(255,255,255,0.32)_42%,rgba(124,58,237,0.08)_100%)]" />
      {item.image ? (
        <RuntimeImage
          src={item.image}
          alt={item.title}
          loading={loading}
          className={cn(
            "relative z-10 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]",
            imageClassName
          )}
        />
      ) : (
        // داده‌ی واقعی ممکن است تصویر نداشته باشد؛ به‌جای <img src=""> (که هشدار و
        // بارگذاریِ دوبارهٔ صفحه می‌سازد) از اموجیِ آیتم به‌عنوان جایگزین استفاده می‌کنیم.
        <span
          aria-hidden="true"
          className="relative z-10 flex h-full w-full items-center justify-center text-5xl transition-transform duration-500 ease-out group-hover:scale-[1.045] sm:text-6xl"
        >
          {item.emoji}
        </span>
      )}
      <div className="pointer-events-none absolute inset-x-5 bottom-0 h-px bg-gradient-to-l from-transparent via-white/90 to-transparent" />
      {children}
    </div>
  );
}

function rankBadgeClass(rank: number) {
  if (rank === 1) return "from-amber-300 via-yellow-400 to-orange-500 text-white shadow-[0_12px_30px_rgba(245,158,11,0.26)]";
  if (rank === 2) return "from-slate-100 via-slate-200 to-slate-300 text-slate-700 shadow-[0_12px_26px_rgba(100,116,139,0.16)]";
  if (rank === 3) return "from-orange-300 via-orange-400 to-rose-400 text-white shadow-[0_12px_28px_rgba(249,115,22,0.22)]";
  return "from-slate-50 via-white to-slate-100 text-slate-500 shadow-[0_10px_22px_rgba(100,116,139,0.10)]";
}

function WeeklyRankBadge({ rank, compact = false }: { rank: number; compact?: boolean }) {
  return (
    <span
      aria-label={`رتبه ${fa(rank)}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-black ring-1 ring-white/80",
        compact ? "h-10 min-w-10 px-3 text-base" : "h-12 min-w-12 px-3.5 text-[20px]",
        rankBadgeClass(rank)
      )}
    >
      {fa(rank)}
    </span>
  );
}

function TypePill({ item, compact = false }: { item: WeeklyItem; compact?: boolean }) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl border font-black",
        compact ? "px-2.5 py-1.5 text-[11px]" : "px-3.5 py-2 text-xs",
        meta.pill
      )}
    >
      <TypeIcon className={cn(compact ? "h-3 w-3" : "h-3.5 w-3.5")} />
      {meta.label}
    </span>
  );
}

function WeeklyTitleLink({ item, id, compact = false }: { item: WeeklyItem; id: string; compact?: boolean }) {
  return (
    <h3
      id={id}
      className={cn(
        "font-black tracking-[-0.035em] text-slate-950",
        compact ? "text-[16px] leading-7" : "text-[24px] leading-9 md:text-[26px]"
      )}
    >
      <a
        href={getWeeklyItemHref(item)}
        itemProp="url"
        className="weekly-line-clamp-2 relative z-20 rounded-xl transition-colors duration-300 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-4"
      >
        <span itemProp="name">{item.title}</span>
      </a>
    </h3>
  );
}

function CardStat({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl bg-white/80 px-2.5 py-2 text-center ring-1 ring-slate-100">
      <span className="inline-flex items-center gap-1 text-[12px] font-black text-slate-600">
        <Icon className="h-3.5 w-3.5" />
        {value}
      </span>
      <span className="text-[10px] font-bold text-slate-400">{label}</span>
    </span>
  );
}

function TopRankCard({ item, rank, featured, isCompact }: { item: WeeklyItem; rank: number; featured?: boolean; isCompact?: boolean }) {
  return (
    <article
      dir="rtl"
      aria-labelledby={`weekly-item-${item.id}-title`}
      itemScope
      itemType="https://schema.org/CreativeWork"
      className={cn(
        "group relative flex h-full min-h-[410px] flex-col overflow-hidden rounded-[28px] border bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_52px_rgba(88,28,135,0.11)] sm:p-5",
        isCompact && "min-h-[360px]",
        featured
          ? "border-amber-300 shadow-[0_18px_48px_rgba(245,158,11,0.13)]"
          : "border-slate-200 shadow-[0_12px_34px_rgba(100,70,160,0.06)]"
      )}
    >
      {/* لینکِ کششی: کلِ کارت (و عکس) کلیک‌پذیر می‌شود؛ از نظر دسترسی پنهان است چون تایتل لینکِ اصلی است. */}
      <a
        href={getWeeklyItemHref(item)}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 z-10"
      />
      <div className="flex items-center justify-between gap-3">
        <WeeklyRankBadge rank={rank} />
        <TypePill item={item} />
      </div>

      <WeeklyItemImage
        item={item}
        loading={featured ? "eager" : "lazy"}
        className="mt-4 aspect-[16/9] w-full rounded-[26px] border border-white/90 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.75),0_14px_30px_rgba(91,33,182,0.10)]"
      />
      <meta itemProp="image" content={item.image} />

      <div className="flex flex-1 flex-col pt-4 text-right">
        <WeeklyTitleLink item={item} id={`weekly-item-${item.id}-title`} />
        <p itemProp="creator" className="mt-1.5 text-sm font-bold text-slate-400">{item.creator}</p>
        <p itemProp="description" className="weekly-line-clamp-2 mt-2 min-h-[52px] text-sm font-semibold leading-7 text-slate-500">
          {item.description}
        </p>

        <div className="mt-auto pt-4">
          <div className="mb-3 flex items-center justify-between gap-3 rounded-3xl bg-slate-50 px-4 py-3 ring-1 ring-slate-100">
            <span className="inline-flex items-center gap-2 text-[20px] font-black text-rose-500">
              <Heart className="h-5 w-5 fill-current" />
              {fa(item.likes)}
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-black text-emerald-600 ring-1 ring-emerald-100">
              +{fa(item.growth)}٪ رشد
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-[22px] bg-slate-50/80 p-2 ring-1 ring-slate-100">
            <CardStat icon={Eye} value={compact(item.views)} label="بازدید" />
            <CardStat icon={ShoppingCart} value={item.buyIntent ? fa(item.buyIntent) : "—"} label="قصد خرید" />
            <CardStat icon={MessageCircle} value={fa(item.comments)} label="نظر" />
          </div>
        </div>
      </div>
    </article>
  );
}

function InlineMetric({ icon: Icon, value }: { icon: LucideIcon; value: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5 text-[13px] font-black text-slate-500">
      <Icon className="h-4 w-4" />
      <span>{value}</span>
    </div>
  );
}

function Separator() {
  return <span className="mx-auto h-5 w-px bg-slate-200" />;
}

function SmallRankCard({ item, rank, className }: { item: WeeklyItem; rank: number; className?: string }) {
  return (
    <article
      dir="rtl"
      aria-labelledby={`weekly-small-item-${item.id}-title`}
      itemScope
      itemType="https://schema.org/CreativeWork"
      className={cn(
        "group relative flex h-full min-h-[335px] flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white p-3.5 shadow-[0_10px_28px_rgba(100,70,160,0.055)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(100,70,160,0.10)]",
        className
      )}
    >
      {/* لینکِ کششی: کلِ کارت و عکس کلیک‌پذیر می‌شود (تایتل لینکِ اصلیِ دسترسی‌پذیر است). */}
      <a
        href={getWeeklyItemHref(item)}
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 z-10"
      />
      <div className="flex items-center justify-between gap-2">
        <WeeklyRankBadge rank={rank} compact />
        <TypePill item={item} compact />
      </div>

      <WeeklyItemImage
        item={item}
        className="mt-3 aspect-[16/9] w-full rounded-[20px] border border-white/90 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.7),0_10px_22px_rgba(91,33,182,0.08)]"
      />
      <meta itemProp="image" content={item.image} />

      <div className="flex flex-1 flex-col pt-3 text-right">
        <WeeklyTitleLink item={item} id={`weekly-small-item-${item.id}-title`} compact />
        <p itemProp="creator" className="mt-1 truncate text-[11px] font-bold text-slate-400">{item.creator}</p>
        <p itemProp="description" className="weekly-line-clamp-2 mt-2 min-h-[42px] text-[12px] font-semibold leading-5 text-slate-500">
          {item.description}
        </p>

        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
            <span className="inline-flex items-center gap-1 text-[13px] font-black text-rose-500">
              <Heart className="h-3.5 w-3.5 fill-current" />
              {fa(item.likes)}
            </span>
            <span className="text-[11px] font-black text-emerald-600">+{fa(item.growth)}٪</span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10.5px] font-black text-slate-400">
            <span className="inline-flex items-center justify-center gap-1 rounded-xl bg-white px-2 py-1.5 ring-1 ring-slate-100">
              <Eye className="h-3 w-3" />
              {compact(item.views)}
            </span>
            <span className="inline-flex items-center justify-center gap-1 rounded-xl bg-white px-2 py-1.5 ring-1 ring-slate-100">
              <ShoppingCart className="h-3 w-3" />
              {item.buyIntent ? fa(item.buyIntent) : "—"}
            </span>
            <span className="inline-flex items-center justify-center gap-1 rounded-xl bg-white px-2 py-1.5 ring-1 ring-slate-100">
              <MessageCircle className="h-3 w-3" />
              {fa(item.comments)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

type WeeklyShareCounter = {
  count: number;
  position: number | null;
  nextPosition: number;
  alreadyShared: boolean;
};

async function fetchWeeklyShareCounter(): Promise<WeeklyShareCounter> {
  const response = await fetch("/api/weekly-discovery/share", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof payload?.error === "string" ? payload.error : "شمارنده اشتراک در دسترس نیست.");
  }

  const count = Number(payload?.count);
  const position = Number(payload?.position);
  const nextPosition = Number(payload?.nextPosition);

  return {
    count: Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0,
    position: Number.isFinite(position) && position > 0 ? Math.floor(position) : null,
    nextPosition: Number.isFinite(nextPosition) && nextPosition > 0 ? Math.floor(nextPosition) : 1,
    alreadyShared: Boolean(payload?.alreadyShared),
  };
}

function WeeklyShareCardSection({
  period,
  topThree,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
}: {
  period: WeeklyPeriod;
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
}) {
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [shareCount, setShareCount] = useState<number | null>(null);
  const [sharePosition, setSharePosition] = useState<number | null>(null);
  const [nextSharePosition, setNextSharePosition] = useState<number | null>(null);
  const [alreadyShared, setAlreadyShared] = useState(false);

  function applyCounter(counter: WeeklyShareCounter) {
    setShareCount(counter.count);
    setSharePosition(counter.position);
    setNextSharePosition(counter.nextPosition);
    setAlreadyShared(counter.alreadyShared);
  }

  useEffect(() => {
    let active = true;
    fetchWeeklyShareCounter()
      .then((counter) => {
        if (active) applyCounter(counter);
      })
      .catch(() => {
        if (!active) return;
        setShareCount(null);
        setSharePosition(null);
        setNextSharePosition(null);
        setAlreadyShared(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function reserveSharePosition(): Promise<{ position: number; created: boolean }> {
    const response = await fetch("/api/weekly-discovery/share", { method: "POST" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(typeof payload?.error === "string" ? payload.error : "ثبت جایگاه اشتراک انجام نشد.");
    }

    const position = Number(payload?.position);
    const count = Number(payload?.count);
    const nextPosition = Number(payload?.nextPosition);
    if (!Number.isFinite(position) || position <= 0) {
      throw new Error("جایگاه اشتراک معتبر دریافت نشد.");
    }

    const normalizedPosition = Math.floor(position);
    const counter: WeeklyShareCounter = {
      count: Number.isFinite(count) && count >= 0 ? Math.floor(count) : normalizedPosition,
      position: normalizedPosition,
      nextPosition: Number.isFinite(nextPosition) && nextPosition > 0 ? Math.floor(nextPosition) : normalizedPosition,
      alreadyShared: true,
    };
    applyCounter(counter);

    return {
      position: normalizedPosition,
      created: Boolean(payload?.created),
    };
  }

  async function rollbackReservedPosition() {
    const response = await fetch("/api/weekly-discovery/share", { method: "DELETE" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload?.rolledBack) return;

    const count = Number(payload?.count);
    const nextPosition = Number(payload?.nextPosition);
    setShareCount(Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0);
    setSharePosition(null);
    setNextSharePosition(Number.isFinite(nextPosition) && nextPosition > 0 ? Math.floor(nextPosition) : 1);
    setAlreadyShared(false);
  }

  async function positionForDownload() {
    if (sharePosition) return sharePosition;
    if (nextSharePosition) return nextSharePosition;
    const counter = await fetchWeeklyShareCounter();
    applyCounter(counter);
    return counter.position ?? counter.nextPosition;
  }

  async function getCardImage(position: number) {
    return renderWeeklyCardCanvas({
      topThree,
      totalLikes,
      productCount,
      ideaCount,
      campaignCount,
      sharePosition: position,
      period,
    });
  }

  async function handleShareCard() {
    let createdPosition = false;
    try {
      setIsSharing(true);
      const reservation = await reserveSharePosition();
      createdPosition = reservation.created;
      const position = reservation.position;
      const shareText = `منتخب‌های این هفته رواج را ببین. جایگاه من در اشتراک‌گذاری این کارت: ${fa(position)}.`;
      const blob = await getCardImage(position);
      const file = new File([blob], "ravaj-weekly-card.png", { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: "کارت هفتگی رواج",
          text: shareText,
          files: [file],
        });
        return;
      }

      if (navigator.share) {
        await navigator.share({
          title: "کارت هفتگی رواج",
          text: shareText,
          url: window.location.href,
        });
        return;
      }

      downloadBlob(blob, "ravaj-weekly-card.png");
      await navigator.clipboard?.writeText(`${shareText}\n${window.location.href}`);
      window.alert("تصویر دانلود و متن اشتراک‌گذاری کپی شد.");
    } catch (error) {
      if (createdPosition) await rollbackReservedPosition();
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error(error);
      window.alert(error instanceof Error ? error.message : "اشتراک‌گذاری کارت انجام نشد. دوباره تلاش کن.");
    } finally {
      setIsSharing(false);
    }
  }

  async function handleDownloadImage() {
    try {
      setIsDownloading(true);
      const position = await positionForDownload();
      const blob = await getCardImage(position);
      downloadBlob(blob, "ravaj-weekly-card.png");
    } catch (error) {
      console.error(error);
      window.alert(error instanceof Error ? error.message : "دانلود کارت انجام نشد. دوباره تلاش کن.");
    } finally {
      setIsDownloading(false);
    }
  }

  const displayedPosition = sharePosition ?? nextSharePosition;

  return (
    <section
      id="weekly-share-card"
      dir="rtl"
      aria-labelledby="weekly-share-card-title"
      className="mx-auto mt-12 max-w-[1100px] rounded-[28px] border border-[#ebe4f7] bg-white p-5 shadow-[0_14px_42px_rgba(91,33,182,0.06)] md:mt-16 md:p-6"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="text-[13px] font-black text-violet-700">کارت هفتگی</div>

          <h2 id="weekly-share-card-title" className="mt-2 text-[26px] font-black leading-[1.15] tracking-[-0.05em] text-slate-950 md:text-[34px]">
            منتخب‌های این هفته را به اشتراک بگذار
          </h2>

          <p className="mt-3 max-w-[640px] text-[14px] font-semibold leading-7 text-slate-600">
            یک کارت تصویری از سه مورد برتر هفته آماده می‌شود؛ می‌توانی آن را دانلود کنی یا مستقیماً به اشتراک بگذاری.
          </p>

          <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-black text-slate-500">
            <span className="rounded-full bg-violet-50 px-3 py-1.5 text-violet-700">
              {fa(topThree.length)} مورد منتخب
            </span>
            <span className="rounded-full bg-rose-50 px-3 py-1.5 text-rose-600">
              {fa(totalLikes)} پسند ثبت‌شده
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-700">
              {period.dateRange}
            </span>
            {displayedPosition !== null ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700">
                <Users className="h-3.5 w-3.5" />
                {alreadyShared
                  ? `جایگاه اشتراک شما: ${fa(displayedPosition)}`
                  : `جایگاه بعدی: ${fa(displayedPosition)}`}
              </span>
            ) : null}
            {shareCount !== null && shareCount > 0 ? (
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">
                {fa(shareCount)} بار اشتراک‌گذاری
              </span>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:min-w-[360px]">
          <button
            type="button"
            onClick={handleShareCard}
            disabled={isSharing || isDownloading}
            className="group relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[18px] bg-gradient-to-l from-[#5b21b6] via-[#7c3aed] to-[#4c1d95] bg-[length:180%_100%] px-5 py-3 text-sm font-black text-white shadow-[0_14px_28px_rgba(124,58,237,0.2)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[position:100%_0] hover:shadow-[0_18px_34px_rgba(124,58,237,0.28)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-70"
          >
            <span className="relative z-10">{isSharing ? "در حال آماده‌سازی..." : "اشتراک‌گذاری کارت"}</span>
            <Share2 className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:rotate-12 group-hover:scale-110" />
          </button>

          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={isDownloading || isSharing}
            className="group relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[18px] border border-violet-200 bg-white px-5 py-3 text-sm font-black text-violet-700 shadow-sm transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-violet-50 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(124,58,237,0.14)] hover:before:w-full active:scale-[0.98] disabled:pointer-events-none disabled:opacity-70"
          >
            <span className="relative z-10">{isDownloading ? "در حال آماده‌سازی..." : "دانلود تصویر"}</span>
            <Download className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:stroke-[2.8]" />
          </button>
        </div>
      </div>

    </section>
  );
}

function ShareBenefitCard({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/80 bg-white/84 p-3.5 shadow-[0_8px_20px_rgba(91,33,182,0.04)] backdrop-blur">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 shadow-inner">
        <Icon className="h-[18px] w-[18px]" />
      </div>
      <div className="text-[16px] font-black tracking-[-0.03em] text-slate-900">{title}</div>
      <p className="mt-1.5 text-[12px] font-bold leading-5 text-slate-500">{text}</p>
    </div>
  );
}

function SharePreview({
  topThree,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
  sharePosition,
  period,
  forExport = false,
}: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
  period: WeeklyPeriod;
  forExport?: boolean;
}) {
  const first = topThree[0];
  const second = topThree[1];
  const third = topThree[2];

  const stats = [
    { icon: Heart, label: 'لایک کل', value: fa(totalLikes), tone: 'rose' as const },
    { icon: Box, label: 'محصول', value: fa(productCount), tone: 'violet' as const },
    { icon: Lightbulb, label: 'ایده', value: fa(ideaCount), tone: 'emerald' as const },
    { icon: Megaphone, label: 'کمپین', value: fa(campaignCount), tone: 'amber' as const },
  ];

  return (
    <section
      className={cn(
        'relative rounded-[30px] bg-white p-2 shadow-[0_14px_34px_rgba(92,52,170,0.08)] md:rounded-[34px] md:p-3 print:rounded-none print:bg-transparent print:p-0 print:shadow-none',
        forExport && 'rounded-[34px] bg-transparent p-0 shadow-none'
      )}
    >
      <div className="relative overflow-hidden rounded-[30px] border border-violet-200/80 bg-[linear-gradient(145deg,#ffffff_0%,#faf7ff_48%,#fff8ea_100%)] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)] md:p-5">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_15%,rgba(124,58,237,0.11),transparent_28%),radial-gradient(circle_at_82%_80%,rgba(251,191,36,0.14),transparent_26%)]" />
        <div className="pointer-events-none absolute -left-16 -top-12 h-44 w-44 rounded-full border border-violet-100/90" />
        <div className="pointer-events-none absolute -left-8 top-16 h-28 w-28 rounded-full border border-violet-100/60" />
        <div className="pointer-events-none absolute left-6 top-6 h-10 w-10 rounded-tl-[18px] border-l-[4px] border-t-[4px] border-amber-300" />
        <div className="pointer-events-none absolute right-6 top-6 h-10 w-10 rounded-tr-[18px] border-r-[4px] border-t-[4px] border-amber-300" />
        <div className="pointer-events-none absolute bottom-6 left-6 h-10 w-10 rounded-bl-[18px] border-b-[4px] border-l-[4px] border-violet-200" />
        <div className="pointer-events-none absolute bottom-6 right-6 h-10 w-10 rounded-br-[18px] border-b-[4px] border-r-[4px] border-violet-200" />

        <div dir="rtl" className="relative z-10">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-[16px] font-black text-violet-700 shadow-[0_8px_18px_rgba(124,58,237,0.10)]">
              <WalletCards className="h-4 w-4" />
              رواج
            </div>
            <h3 className="mx-auto mt-4 max-w-[580px] text-[30px] font-black leading-[1.12] tracking-[-0.05em] text-slate-950 md:text-[40px]">
              کشف‌های این هفته رواج
            </h3>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-5 py-2 text-[14px] font-black text-violet-700 shadow-[0_8px_18px_rgba(251,191,36,0.10)]">
              <CalendarDays className="h-4 w-4 text-amber-500" />
              {period.label} · {period.dateRange}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {stats.map((stat) => (
              <ExportStatCard key={stat.label} icon={stat.icon} label={stat.label} value={stat.value} tone={stat.tone} />
            ))}
          </div>

          {first ? <ExportFeaturedWinner item={first} rank={1} /> : null}

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {second ? <ExportCompactWinner item={second} rank={2} accent="violet" /> : null}
            {third ? <ExportCompactWinner item={third} rank={3} accent="emerald" /> : null}
          </div>

          <div className="mt-4 rounded-[22px] border border-amber-200 bg-[linear-gradient(90deg,#fff9ea_0%,#ffffff_45%,#fff7e6_100%)] px-4 py-3 shadow-[0_12px_22px_rgba(251,191,36,0.10)] md:px-4 md:py-3">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-violet-500 text-white shadow-[0_12px_20px_rgba(124,58,237,0.22)]">
                <Users className="h-5 w-5" />
              </div>
              <p className="flex-1 text-[14px] font-black leading-6 text-slate-900 md:text-[16px] md:leading-7">
                جایگاه اشتراک این کارت: <span className="text-violet-700">{fa(sharePosition)}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ExportStatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: 'violet' | 'emerald' | 'amber' | 'rose';
}) {
  const tones = {
    violet: 'bg-violet-50 text-violet-700 border-violet-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
  };

  return (
    <div className="rounded-[17px] border border-white/70 bg-white/86 px-2.5 py-2.5 text-center shadow-[0_10px_22px_rgba(15,23,42,0.05)] backdrop-blur">
      <div className={cn('mx-auto flex h-9 w-9 items-center justify-center rounded-2xl border', tones[tone])}>
        <Icon className="h-[18px] w-[18px]" />
      </div>
      <div className="mt-1.5 text-[18px] font-black text-slate-950 md:text-[20px]">{value}</div>
      <div className="mt-0.5 text-[11px] font-black text-slate-500">{label}</div>
    </div>
  );
}

function ExportFeaturedWinner({
  item,
  rank,
}: {
  item: WeeklyItem;
  rank: number;
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <div className="mt-5 overflow-hidden rounded-[26px] border border-white/80 bg-white/92 p-4 shadow-[0_18px_34px_rgba(91,33,182,0.08)] md:p-5">
      <div className="grid items-center gap-5 md:grid-cols-[135px_minmax(0,1fr)]">
        <div className="relative mx-auto h-36 w-36">
          <WeeklyItemImage
            item={item}
            loading="eager"
            className="h-32 w-32 rounded-[28px] border border-white/90 shadow-[0_14px_26px_rgba(91,33,182,0.10)] md:h-36 md:w-36"
          />
          <div className="absolute -bottom-4 right-1/2 z-20 flex h-12 w-12 translate-x-1/2 items-center justify-center rounded-full border-[4px] border-amber-300 bg-white text-[23px] font-black text-amber-600 shadow-[0_10px_20px_rgba(251,191,36,0.16)]">
            {fa(rank)}
          </div>
        </div>

        <div className="text-right">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-black', meta.pill)}>
              <TypeIcon className="h-4 w-4" />
              {meta.label}
            </div>
            <div className="rounded-full bg-amber-50 px-3 py-1.5 text-[12px] font-black text-amber-700">
              رتبه اول هفته
            </div>
          </div>

          <h4 className="mt-4 text-[23px] font-black leading-[1.2] tracking-[-0.04em] text-slate-950 md:text-[26px]">
            {item.title}
          </h4>
          <div className="mt-1.5 text-[13px] font-black text-slate-400 md:text-[14px]">{item.creator}</div>
          <p className="mt-2 max-w-[480px] text-[12px] font-bold leading-6 text-slate-500 md:text-[13px]">
            {item.description}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
            <ExportMetric icon={Heart} label="لایک" value={fa(item.likes)} tone="rose" />
            <ExportMetric icon={Eye} label="بازدید" value={fa(item.views)} tone="violet" />
            <ExportMetric icon={ShoppingCart} label="می‌خرم" value={item.buyIntent ? fa(item.buyIntent) : '—'} tone="amber" />
            <ExportMetric icon={TrendingUp} label="رشد" value={`+${fa(item.growth)}%`} tone="emerald" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ExportCompactWinner({
  item,
  rank,
  accent,
}: {
  item: WeeklyItem;
  rank: number;
  accent: 'violet' | 'emerald';
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;
  const accentTone = accent === 'violet'
    ? 'border-violet-300 text-violet-700 bg-violet-50'
    : 'border-emerald-300 text-emerald-700 bg-emerald-50';

  return (
    <div className="rounded-[22px] border border-white/80 bg-white/88 p-3.5 shadow-[0_12px_24px_rgba(15,23,42,0.05)]">
      <div className="flex items-start gap-4">
        <div className="relative h-20 w-20 shrink-0">
          <WeeklyItemImage
            item={item}
            loading="eager"
            className="h-20 w-20 rounded-[20px] border border-white/80 shadow-[0_12px_24px_rgba(100,70,160,0.10)]"
          />
          <div className={cn('absolute -bottom-3 right-1/2 z-20 flex h-9 w-9 translate-x-1/2 items-center justify-center rounded-full border-[3px] bg-white text-[18px] font-black shadow-[0_8px_18px_rgba(15,23,42,0.08)]', accent === 'violet' ? 'border-violet-300 text-violet-700' : 'border-emerald-300 text-emerald-700')}>
            {fa(rank)}
          </div>
        </div>

        <div className="min-w-0 flex-1 text-right">
          <div className="flex items-center justify-between gap-2">
            <div className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-black', meta.pill)}>
              <TypeIcon className="h-3.5 w-3.5" />
              {meta.label}
            </div>
            <div className={cn('rounded-full border px-2.5 py-1 text-[11px] font-black', accentTone)}>
              رتبه {fa(rank)}
            </div>
          </div>
          <h5 className="mt-2 text-[16px] font-black leading-6 tracking-[-0.03em] text-slate-950">{item.title}</h5>
          <div className="mt-0.5 text-[12px] font-black text-slate-400">{item.creator}</div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] font-black">
            <span className="inline-flex items-center gap-1 text-rose-500"><Heart className="h-3.5 w-3.5 fill-current" />{fa(item.likes)}</span>
            <span className="inline-flex items-center gap-1 text-slate-500"><Eye className="h-3.5 w-3.5" />{fa(item.views)}</span>
            <span className="inline-flex items-center gap-1 text-emerald-600"><TrendingUp className="h-3.5 w-3.5" />+{fa(item.growth)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExportMetric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: 'violet' | 'emerald' | 'amber' | 'rose';
}) {
  const tones = {
    violet: 'bg-violet-50 text-violet-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-600',
  };

  return (
    <div className="rounded-[16px] border border-slate-100 bg-slate-50/70 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className={cn('flex h-7 w-7 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="text-[13px] font-black text-slate-900">{value}</div>
      </div>
      <div className="mt-1 text-[10px] font-black text-slate-400">{label}</div>
    </div>
  );
}

function MobileSummaryPill({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "violet" | "emerald" | "amber" | "rose";
}) {
  const color = {
    violet: "text-violet-600 bg-violet-50 border-violet-100",
    emerald: "text-emerald-600 bg-emerald-50 border-emerald-100",
    amber: "text-amber-600 bg-amber-50 border-amber-100",
    rose: "text-rose-500 bg-rose-50 border-rose-100",
  }[tone];

  return (
    <div className={cn("flex min-w-0 items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-[12px] font-black", color)}>
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 text-slate-900">{value}</span>
    </div>
  );
}

function MobileWinnerCard({
  item,
  rank,
  tone,
  bg,
}: {
  item: WeeklyItem;
  rank: number;
  tone: string;
  bg: string;
}) {
  return (
    <article className={cn("relative flex items-center gap-3 rounded-[22px] border border-white/80 bg-gradient-to-l p-3 shadow-[0_10px_24px_rgba(100,70,160,0.08)]", bg)}>
      <WeeklyItemImage
        item={item}
        className="h-20 w-20 shrink-0 rounded-[20px] border border-white/80 bg-white/72 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.75)]"
      />

      <div className="min-w-0 flex-1">
        <div className={cn("mb-1 flex h-8 w-8 items-center justify-center rounded-full border-[3px] bg-white text-[16px] font-black", tone)}>
          {fa(rank)}
        </div>
        <h4 className="truncate text-[15px] font-black text-slate-950">{item.title}</h4>
        <div className="mt-1 inline-flex items-center gap-1 text-[12px] font-black text-rose-500">
          <Heart className="h-3.5 w-3.5 fill-current" />
          {fa(item.likes)} لایک
        </div>
      </div>
    </article>
  );
}

function InfoLine({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "violet" | "emerald" | "amber" | "rose";
}) {
  const color = {
    violet: "text-violet-600",
    emerald: "text-emerald-600",
    amber: "text-amber-600",
    rose: "text-rose-500",
  }[tone];

  return (
    <div className="flex items-center justify-between py-2.5">
      <span className={cn("inline-flex items-center gap-2", color)}>
        <Icon className="h-3.5 w-3.5" />
        {label}
      </span>
      <span className="text-slate-800">{value}</span>
    </div>
  );
}
