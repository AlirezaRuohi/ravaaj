import { NextRequest } from "next/server";
import { chromium } from "playwright";
import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSafeExportUrl(request: NextRequest, exportPath: unknown) {
  const origin = request.nextUrl.origin;
  const fallbackPath = "/weekly-discovery";
  const rawPath =
    typeof exportPath === "string" && exportPath.startsWith("/")
      ? exportPath
      : fallbackPath;

  const url = new URL(rawPath, origin);
  url.searchParams.set("export", "weekly-card");
  return url.toString();
}

async function applyRoundedTransparentCorners(
  png: Buffer,
  radius = 42,
) {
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

  return image
    .composite([
      {
        input: maskSvg,
        blend: "dest-in",
      },
    ])
    .png()
    .toBuffer();
}

export async function POST(request: NextRequest) {
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;

  try {
    const body = await request.json().catch(() => ({}));
    const exportUrl = getSafeExportUrl(request, body?.exportPath);

    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const context = await browser.newContext({
      viewport: { width: 920, height: 1180 },
      deviceScaleFactor: 2,
      locale: "fa-IR",
      colorScheme: "light",
    });

    const page = await context.newPage();

    await page.goto(exportUrl, { waitUntil: "domcontentloaded" });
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
