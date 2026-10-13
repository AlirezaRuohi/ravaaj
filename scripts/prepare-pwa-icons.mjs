import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const source = path.join(root, "public/images/brand/pwa-512.png");
const iconsDir = path.join(root, "public/icons");
const applePath = path.join(root, "app/apple-icon.png");

const sourceMeta = await sharp(source).metadata();
if (sourceMeta.format !== "png" || sourceMeta.width !== 512 || sourceMeta.height !== 512 || !sourceMeta.hasAlpha) {
  throw new Error("The official 512x512 transparent Rawag PNG is required.");
}

const corner = await sharp(source)
  .ensureAlpha()
  .extract({ left: 0, top: 0, width: 1, height: 1 })
  .raw()
  .toBuffer();

if (corner[3] !== 0) {
  throw new Error("The official Rawag source icon must have a transparent background.");
}

await mkdir(iconsDir, { recursive: true });

const renderMark = async (size) => {
  const output = path.join(iconsDir, `rawag-pwa-${size}.png`);
  await sharp(source)
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(output);
  return { output, size };
};

const maskableMark = await sharp(source)
  .resize(300, 300)
  .png()
  .toBuffer();

const maskableOutput = path.join(iconsDir, "rawag-pwa-maskable-512.png");
await sharp({
  create: { width: 512, height: 512, channels: 4, background: "#ffffff" },
})
  .composite([{ input: maskableMark, left: 106, top: 106 }])
  .png({ compressionLevel: 9 })
  .toFile(maskableOutput);

const appleMark = await sharp(source)
  .resize(154, 154)
  .png()
  .toBuffer();

await sharp({
  create: { width: 180, height: 180, channels: 4, background: "#ffffff" },
})
  .composite([{ input: appleMark, left: 13, top: 13 }])
  .flatten({ background: "#ffffff" })
  .png({ compressionLevel: 9 })
  .toFile(applePath);

const outputs = [
  await renderMark(192),
  await renderMark(512),
  { output: maskableOutput, size: 512 },
  { output: applePath, size: 180 },
];

for (const { output, size } of outputs) {
  const meta = await sharp(output).metadata();
  if (meta.format !== "png" || meta.width !== size || meta.height !== size) {
    throw new Error(`Generated PNG failed validation: ${output}`);
  }
  const cornerPixel = await sharp(output)
    .ensureAlpha()
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .raw()
    .toBuffer();
  const transparent = output.includes("rawag-pwa-192.png") || output.includes("rawag-pwa-512.png");
  if (transparent && cornerPixel[3] !== 0) {
    throw new Error(`Expected transparent background: ${output}`);
  }
  if (!transparent && (cornerPixel[0] !== 255 || cornerPixel[1] !== 255 || cornerPixel[2] !== 255)) {
    throw new Error(`Expected white background: ${output}`);
  }
  console.log(`✓ PWA PNG: ${path.relative(root, output)}, ${size}x${size}`);
}
