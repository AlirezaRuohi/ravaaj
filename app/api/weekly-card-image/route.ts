import { NextRequest } from "next/server";
import { chromium } from "playwright";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSafeExportUrl(
  request: NextRequest,
  exportPath: unknown,
  sharePosition: unknown,
) {
  const origin = request.nextUrl.origin;
  const fallbackPath = "/weekly-discovery";
  const rawPath =
    typeof exportPath === "string" && exportPath.startsWith("/")
      ? exportPath
      : fallbackPath;

  const url = new URL(rawPath, origin);
  url.searchParams.set("export", "weekly-card");
  // موقعیتِ واقعیِ اشتراکِ کاربر را به صفحهٔ خروجی می‌رسانیم تا روی تصویر همان عدد بیفتد.
  const pos = Number(sharePosition);
  if (Number.isFinite(pos) && pos > 0) {
    url.searchParams.set("pos", String(Math.floor(pos)));
  }
  return url.toString();
}

// گرد کردنِ گوشه‌های PNG صرفاً تزئینی است و به ماژولِ نیتیوِ `sharp` نیاز دارد.
// روی برخی محیط‌ها (مثلاً ویندوز با خطای ERR_DLOPEN_FAILED) sharp لود نمی‌شود؛
// در آن صورت نباید کلِ خروجی شکست بخورد — همان اسکرین‌شاتِ خام را برمی‌گردانیم
// (خودِ کارت گوشهٔ گرد روی پس‌زمینهٔ شفاف دارد، پس ظاهرش سالم است).
async function applyRoundedTransparentCorners(
  png: Buffer,
  radius = 42,
): Promise<Buffer> {
  try {
    const sharp = (await import("sharp")).default;
    const image = sharp(png).ensureAlpha();
    const meta = await image.metadata();

    if (!meta.width || !meta.height) {
      return png;
    }

    const maskSvg = Buffer.from(
      `<svg width="${meta.width}" height="${meta.height}" viewBox="0 0 ${meta.width} ${meta.height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${meta.width}" height="${meta.height}" rx="${radius}" ry="${radius}" fill="white" />
      </svg>`,
    );

    return await image
      .composite([
        {
          input: maskSvg,
          blend: "dest-in",
        },
      ])
      .png()
      .toBuffer();
  } catch (error) {
    // sharp در دسترس نیست یا پردازش شکست خورد → خروجیِ خام (بدونِ گرد کردنِ گوشه).
    console.warn("Weekly card: sharp rounding skipped:", error instanceof Error ? error.message : error);
    return png;
  }
}

export async function POST(request: NextRequest) {
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;

  try {
    const body = await request.json().catch(() => ({}));
    const exportUrl = getSafeExportUrl(request, body?.exportPath, body?.sharePosition);

    // سقفِ زمانی صریح: اگر مرورگرِ Playwright در دسترس نباشد یا اجرا معلق بماند
    // (مثلاً در محیطِ production که باینریِ مرورگر نصب نشده)، به‌جای هنگِ نامحدود
    // سریع شکست می‌خورد تا کلاینت خطای روشن بگیرد، نه چرخشِ بی‌پایان.
    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      timeout: 20000,
    });

    const context = await browser.newContext({
      viewport: { width: 920, height: 1180 },
      deviceScaleFactor: 2,
      locale: "fa-IR",
      colorScheme: "light",
    });

    const page = await context.newPage();

    await page.goto(exportUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForSelector("#weekly-card-export-target", {
      state: "visible",
      timeout: 15000,
    });
    await page.evaluate(async () => {
      await document.fonts?.ready;
    });

    const card = page.locator("#weekly-card-export-target");
    const png = await card.screenshot({
      type: "png",
      animations: "disabled",
      omitBackground: true,
    });

    await context.close();

    const roundedPng = await applyRoundedTransparentCorners(
      Buffer.from(png),
      40,
    );

    return new Response(new Uint8Array(roundedPng), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'inline; filename="ravaj-weekly-card.png"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Weekly card image generation failed:", error);

    return new Response(`Failed to generate weekly card image: ${message}`, {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  } finally {
    await browser?.close();
  }
}
