import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const generatedBrandFiles = [
  "app/favicon.ico",
  "app/favicon.svg",
  "app/icon.ico",
  "app/icon.png",
  "app/icon1.png",
  "app/apple-icon.png",
  "app/api/pwa-icon/[size]/route.ts",
];

let removed = 0;

for (const relativePath of generatedBrandFiles) {
  const absolutePath = path.join(root, relativePath);
  if (!existsSync(absolutePath)) continue;

  rmSync(absolutePath, { force: true });
  removed += 1;
  console.log(`✓ Removed stale generated brand icon: ${relativePath}`);
}

if (removed === 0) {
  console.log("✓ No stale generated brand icons found.");
} else {
  console.log(`Generated brand icon cleanup complete: ${removed} file(s) removed.`);
}
