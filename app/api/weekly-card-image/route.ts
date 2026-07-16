import serverlessChromium from "@sparticuz/chromium";
import { NextRequest } from "next/server";
import { chromium as playwright, type Page } from "playwright-core";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const EXPORT_PATH = "/weekly-discovery";
const CARD_SELECTOR = "#weekly-card-export-target";

function getSafeExportUrl(request: NextRequest, sharePosition: unknown) {
  const url = new URL(EXPORT_PATH, request.nextUrl.origin);
  url.searchParams.set("export", "weekly-card");

  const position = Number(sharePosition);
  if (Number.isFinite(position) && position > 0) {
    url.searchParams.set("pos", String(Math.floor(position)));
  }
  return url.toString();
}

async function launchScreenshotBrowser() {
  const configuredExecutable = process.env.CHROMIUM_EXECUTABLE_PATH?.trim();
  const executablePath = configuredExecutable || await serverlessChromium.executablePath();

  return playwright.launch({
    args: configuredExecutable ? [] : serverlessChromium.args,
    executablePath,
    headless: true,
    timeout: 25_000,
  });
}

async function waitForCardAssets(page: Page) {
  await page.waitForFunction(
    (selector) => {
      const target = document.querySelector<HTMLElement>(selector);
      return target?.dataset.weeklyCardReady === "true";
    },
    CARD_SELECTOR,
    { timeout: 20_000 },
  );

  const card = page.locator(CARD_SELECTOR);
  await card.scrollIntoViewIfNeeded();

  await page.evaluate(async () => {
    await document.fonts?.ready;

    const waitForImage = (image: HTMLImageElement) => new Promise<void>((resolve) => {
      if (image.complete) {
        resolve();
        return;
      }

      const finish = () => resolve();
      image.addEventListener("load", finish, { once: true });
      image.addEventListener("error", finish, { once: true });
      window.setTimeout(finish, 5_000);
    });

    await Promise.all(Array.from(document.images, waitForImage));
  });

  return card;
}

export async function POST(request: NextRequest) {
  const limit = await consumeRateLimit({
    namespace: "weekly-card-image",
    identifier: getClientIp(request),
    limit: 12,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  let browser: Awaited<ReturnType<typeof launchScreenshotBrowser>> | null = null;

  try {
    const body = await request.json().catch(() => ({}));
    const exportUrl = getSafeExportUrl(request, body?.sharePosition);

    browser = await launchScreenshotBrowser();
    const context = await browser.newContext({
      viewport: { width: 920, height: 1240 },
      deviceScaleFactor: 2,
      locale: "fa-IR",
      colorScheme: "light",
      reducedMotion: "reduce",
    });

    const page = await context.newPage();
    await page.goto(exportUrl, {
      waitUntil: "domcontentloaded",
      timeout: 25_000,
    });

    const card = await waitForCardAssets(page);
    const png = await card.screenshot({
      type: "png",
      animations: "disabled",
      caret: "hide",
      omitBackground: true,
      timeout: 20_000,
    });

    await context.close();

    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": 'inline; filename="ravaj-weekly-card.png"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Weekly-Card-Renderer": "browser-screenshot",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown image generation error";
    console.error("Weekly card browser screenshot failed:", error);

    return new Response(`ساخت تصویر کارت انجام نشد: ${message}`, {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } finally {
    await browser?.close().catch(() => undefined);
  }
}
