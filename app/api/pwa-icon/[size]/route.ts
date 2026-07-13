import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_SIZES = new Set([180, 192, 512]);
const RAVAJ_ICON_PATH = join(process.cwd(), "public", "icons", "ravaj.svg");
const generatedIcons = new Map<string, Promise<Uint8Array>>();

function validSize(value: string) {
  const size = Number(value);
  return Number.isInteger(size) && ALLOWED_SIZES.has(size) ? size : null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size: rawSize } = await params;
  const size = validSize(rawSize);
  if (!size) return new Response("Not found", { status: 404 });

  try {
    // public/icons/ravaj.svg تنها منبع لوگو است. PNG صرفاً خروجی سازگار همان
    // فایل برای Apple و مرورگرهایی است که SVG را به‌عنوان PWA icon قبول نمی‌کنند.
    const maskable = new URL(request.url).searchParams.get("maskable") === "1";
    const cacheKey = `${size}:${maskable ? "maskable" : "any"}`;
    let pending = generatedIcons.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const source = await readFile(RAVAJ_ICON_PATH);
        const inset = maskable ? Math.round(size * 0.12) : 0;
        const rasterSize = size - inset * 2;
        const rasterized = await sharp(source, { density: 384 })
          .resize(rasterSize, rasterSize, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .png()
          .toBuffer();
        const output = maskable
          ? await sharp({
              create: {
                width: size,
                height: size,
                channels: 4,
                background: { r: 251, g: 251, b: 255, alpha: 1 },
              },
            })
              .composite([{ input: rasterized, left: inset, top: inset }])
              .png()
              .toBuffer()
          : rasterized;
        return new Uint8Array(output);
      })();
      generatedIcons.set(cacheKey, pending);
    }
    const output = await pending;

    return new Response(Uint8Array.from(output).buffer, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    generatedIcons.clear();
    console.error("Unable to rasterize public/icons/ravaj.svg", error);
    return new Response("Ravaj icon is unavailable", { status: 404 });
  }
}
