import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const source = path.join(root, "public/images/brand/pwa-512.png");
const destination = path.join(root, "public/icons");

const sourceMeta = await sharp(source).metadata();
if (sourceMeta.width !== 512 || sourceMeta.height !== 512 || !sourceMeta.hasAlpha) {
  throw new Error("PWA logo must be the official transparent 512x512 PNG.");
}

const corner = await sharp(source)
  .ensureAlpha()
  .extract({ left: 0, top: 0, width: 1, height: 1 })
  .raw()
  .toBuffer();

if (corner[3] !== 0) {
  throw new Error("PWA logo has a nontransparent background.");
}

await mkdir(destination, { recursive: true });

const brandedIcon = (size) =>
  sharp(source).resize(size, size).webp({ lossless: true, effort: 5 })
    .toFile(path.join(destination, `rawag-mark-${size}-v3.webp`));

const safeSize = 232;
const maskableLogo = await sharp(source).resize(safeSize, safeSize).png().toBuffer();

const maskableIcon = sharp({
  create: {
    width: 512,
    height: 512,
    channels: 4,
    background: "#ffffff",
  },
})
  .composite([{ input: maskableLogo, left: 140, top: 140 }])
  .webp({ lossless: true, effort: 5 })
  .toFile(path.join(destination, "rawag-maskable-512-v3.webp"));

const generated = await Promise.all([brandedIcon(192), brandedIcon(512), maskableIcon]);

for (const item of generated) {
  console.log(`✓ PWA WebP icon: ${item.width}×${item.height}, ${item.size} bytes`);
}
