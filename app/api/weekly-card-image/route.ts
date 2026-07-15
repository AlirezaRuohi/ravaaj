import { NextRequest } from "next/server";
import { chromium } from "playwright";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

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
    typeof exportPath === "string" &&
    exportPath.startsWith("/") &&
    !exportPath.startsWith("//")
      ? exportPath
      : fallbackPath;

  const url = new URL(rawPath, origin);
  if (url.origin !== origin) {
    url.href = new URL(fallbackPath, origin).href;
  }

  url.searchParams.set("export", "weekly-card");
  const position = Number(sharePosition);
  if (Number.isFinite(position) && position > 0) {
    url.searchParams.set("pos", String(Math.floor(position)));
  }

  return url.toString();
}

async function applyRoundedTransparentCorners(
  png: Buffer,
  radius = 42,
): Promise<Buffer> {
  try {
    const sharp = (await import("sharp")).default;
    const image = sharp(png).ensureAlpha();
    const metadata = await image.metadata();

    if (!metadata.width || !metadata.height) return png;

    const maskSvg = Buffer.from(
      `<svg width="${metadata.width}" height="${metadata.height}" viewBox="0 0 ${metadata.width} ${metadata.height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${metadata.width}" height="${metadata.height}" rx="${radius}" ry="${radius}" fill="white" />
      </svg>`,
    );

    return await image
      .composite([{ input: maskSvg, blend: "dest-in" }])
      .png()
      .toBuffer();
  } catch (error) {
    console.warn(
      "Weekly card: sharp rounding skipped:",
      error instanceof Error ? error.message : error,
    );
    return png;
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

  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;

  try {
    const body = await request.json().catch(() => ({}));
    const exportUrl = getSafeExportUrl(
      request,
      body?.exportPath,
      body?.sharePosition,
    );

    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
      timeout: 20_000,
    });

    const context = await browser.newContext({
      viewport: { width: 920, height: 1180 },
      deviceScaleFactor: 2,
      locale: "fa-IR",
      colorScheme: "light",
    });

    const page = await context.newPage();
    await page.goto(exportUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20_000,
    });
    await page.waitForSelector("#weekly-card-export-target", {
      state: "visible",
      timeout: 15_000,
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
        "X-Content-Type-Options": "nosniff",
        "X-Weekly-Card-Format": "png",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Weekly card image generation failed:", error);

    return new Response(`Failed to generate weekly card image: ${message}`, {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } finally {
    await browser?.close();
  }
}
