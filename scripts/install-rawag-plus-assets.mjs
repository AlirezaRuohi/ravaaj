import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const zip = process.argv[2] && resolve(process.argv[2]);
if (!zip || !existsSync(zip)) {
  process.stderr.write("Usage: node scripts/install-rawag-plus-assets.mjs /path/to/rawag_plus_page_assets_webp.zip\n");
  process.exit(1);
}
const target = resolve("public/images/rawag-plus");
mkdirSync(target, { recursive: true });
const names = [
  "banner/rawag-plus-hero-banner-object.webp",
  "plans/plan-discover-icon.webp",
  "plans/plan-growth-icon.webp",
  "plans/plan-peak-icon.webp",
  ...[
    "ad-free", "prelaunch-chat", "partner-offers", "product-selection-guide", "personal-alerts",
    "priority-support", "content-boost", "feedback-forms-reactions", "advanced-conversation-management",
    "advanced-analytics-report", "special-badges-themes", "linkedin-introduction", "article-with-link",
    "followers-campaign", "message-credit", "extra-member", "extra-media-space", "launch-growth-review-session",
  ].map((name, i) => `addons/addon-${String(i+1).padStart(2,"0")}-${name}.webp`),
];
const sharpAvailable = (() => { try { return Boolean(import.meta.resolve("sharp")); } catch { return false; } })();
let sharp;
if (sharpAvailable) ({ default: sharp } = await import("sharp"));
for (const name of names) {
  if (!/^(banner|plans|addons)\/[a-z0-9-]+\.webp$/.test(name)) throw new Error("Invalid asset filename");
  const content = execFileSync("unzip", ["-p", zip, name], { maxBuffer: 12 * 1024 * 1024 });
  const file = join(target, name);
  mkdirSync(resolve(file, ".."), { recursive: true });
  if (sharp) {
    await sharp(content).resize({ width: name.startsWith("banner/") ? 900 : 480, withoutEnlargement: true }).webp({ quality: 83, effort: 5 }).toFile(file);
  } else {
    writeFileSync(file, content);
  }
}
process.stdout.write(`Installed ${names.length} WebP images under ${target}\n`);
