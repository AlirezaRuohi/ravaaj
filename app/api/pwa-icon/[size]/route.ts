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
  _request: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size: rawSize } = await params;
  const size = validSize(rawSize);
  if (!size) return new Response("Not found", { status: 404 });

  try {
    // public/icons/ravaj.svg همچنان منبع اصلی لوگو است. حاشیه شفاف خود SVG
    // حذف می‌شود و تصویر تا لبه قاب بزرگ می‌شود تا لانچر موبایل آن را داخل
    // یک دایره سفید کوچک نکند.
    const cacheKey = String(size);
    let pending = generatedIcons.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const source = await readFile(RAVAJ_ICON_PATH);
        const trimmed = await sharp(source, { density: 384 })
          .trim()
          .png()
          .toBuffer();
        const output = await sharp(trimmed)
          .resize(size, size, {
            fit: "cover",
            position: "centre",
          })
          .png()
          .toBuffer();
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
