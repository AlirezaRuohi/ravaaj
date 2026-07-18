import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

// Branding is fully static. app/icon.ico is the browser favicon and the PWA
// uses public/icons/ravaj-pwa.svg for the launcher and public/icons/ravaj.ico as fallback.
// This cleanup only removes obsolete generated/conflicting files. It never
// creates, converts, resizes, or overwrites any image.
const conflictingBrandFiles = [
  "app/favicon.ico",
  "app/favicon.svg",
  "app/icon.png",
  "app/icon1.png",
  "app/apple-icon.png",
  "app/api/pwa-icon/[size]/route.ts",
  "public/icons/pwa-192.png",
  "public/icons/pwa-512.png",
];

let removed = 0;

for (const relativePath of conflictingBrandFiles) {
  const absolutePath = path.join(root, relativePath);
  if (!existsSync(absolutePath)) continue;

  rmSync(absolutePath, { force: true });
  removed += 1;
  console.log(`✓ Removed conflicting brand file: ${relativePath}`);
}

if (removed === 0) {
  console.log("✓ Static brand files are already clean.");
} else {
  console.log(`Static brand cleanup complete: ${removed} conflicting file(s) removed.`);
}
