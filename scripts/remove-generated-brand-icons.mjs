import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

// Branding and social preview assets are fully static. app/icon.ico is the
// browser favicon, the PWA uses public/icons/ravaj-pwa.svg, and homepage
// metadata points to public/images/rawag-og.webp. This cleanup removes only
// obsolete generated/conflicting routes and files. It never creates, converts,
// resizes, or overwrites an image.
const conflictingBrandFiles = [
  "app/favicon.ico",
  "app/favicon.svg",
  "app/icon.png",
  "app/icon1.png",
  "app/apple-icon.png",
  // A legacy ImageResponse route crashes Vercel prerendering with Persian font
  // shaping. The social image is now the static /images/rawag-og.webp asset.
  "app/opengraph-image.tsx",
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
