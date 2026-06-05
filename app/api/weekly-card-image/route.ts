import { NextRequest } from "next/server";
import { chromium } from "playwright";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSafeExportUrl(request: NextRequest, exportPath: unknown) {
  const origin = request.nextUrl.origin;
  const fallbackPath = "/weekly-discovery";
  const rawPath = typeof exportPath === "string" && exportPath.startsWith("/") ? exportPath : fallbackPath;

  const url = new URL(rawPath, origin);
  url.searchParams.set("export", "weekly-card");
  return url.toString();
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
      viewport: { width: 1300, height: 760 },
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

    const pngBody = new Uint8Array(png);

    return new Response(pngBody, {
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
