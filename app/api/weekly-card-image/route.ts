import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";
import { NextRequest } from "next/server";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const EXPORT_PATH = "/weekly-discovery";
const CARD_SELECTOR = "#weekly-card-export-target";

type Browser = import("playwright-core").Browser;
type Page = import("playwright-core").Page;

function getSafeExportUrl(request: NextRequest, sharePosition: unknown) {
  const url = new URL(EXPORT_PATH, request.nextUrl.origin);
  url.searchParams.set("export", "weekly-card");

  const position = Number(sharePosition);
  if (Number.isFinite(position) && position > 0) {
    url.searchParams.set("pos", String(Math.floor(position)));
  }
  return url.toString();
}

async function launchScreenshotBrowser(): Promise<Browser> {
  // Keep these imports inside the request try/catch. If Vercel ever misses a
  // runtime asset, the route returns a controlled text error instead of the
  // generic Next.js HTML 500 page produced by a module-load crash.
  const [{ default: serverlessChromium }, { chromium: playwright }] = await Promise.all([
    import("@sparticuz/chromium"),
    import("playwright-core"),
  ]);

  const configuredExecutable = process.env.CHROMIUM_EXECUTABLE_PATH?.trim();
  const executablePath = configuredExecutable || await serverlessChromium.executablePath();
  await access(executablePath);

  return playwright.launch({
    // Playwright owns the temporary browser profile for launch(). Passing
    // --user-data-dir here is rejected; persistent profiles must use
    // launchPersistentContext() instead. This route needs an isolated,
    // disposable Browser plus browser.newContext(), so no custom profile is used.
    args: configuredExecutable ? [] : [...serverlessChromium.args],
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

async function closeBrowser(browser: Browser | null) {
  if (!browser) return;
  try {
    for (const context of browser.contexts()) {
      for (const page of context.pages()) {
        await page.close().catch(() => undefined);
      }
      await context.close().catch(() => undefined);
    }
    await Promise.race([
      browser.close(),
      new Promise<void>((resolve) => setTimeout(resolve, 5_000)),
    ]);
  } catch {
    // The function is already finishing; cleanup must not replace the response.
  }
}

export async function POST(request: NextRequest) {
  const limit = await consumeRateLimit({
    namespace: "weekly-card-image",
    identifier: getClientIp(request),
    limit: 12,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  let browser: Browser | null = null;
  const requestId = randomUUID();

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
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown image generation error";
    console.error("[weekly-card-image] generation failed", {
      requestId,
      message,
      name: error instanceof Error ? error.name : "UnknownError",
      stack: error instanceof Error ? error.stack : undefined,
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      vercelEnv: process.env.VERCEL_ENV,
      region: process.env.VERCEL_REGION,
    });

    return new Response(`ساخت تصویر کارت انجام نشد. شناسه پیگیری: ${requestId}`, {
      status: 500,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  } finally {
    await closeBrowser(browser);
  }
}
