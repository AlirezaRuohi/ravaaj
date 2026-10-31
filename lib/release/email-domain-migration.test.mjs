import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
const sourceRoots = ["app", "components", "lib", "public"];
const allowedLegacyFiles = new Set([
  "lib/site-url.ts",
  "lib/communications/email-domain.ts",
]);
const textExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".scss", ".svg", ".xml", ".txt"]);

async function collectFiles(directory, files = []) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") continue;
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      await collectFiles(absolutePath, files);
      continue;
    }
    if (!textExtensions.has(extname(entry.name))) continue;
    if (/\.(?:test|spec)\.[^.]+$/i.test(entry.name)) continue;
    files.push(absolutePath);
  }
  return files;
}

test("production-facing source uses the canonical Ravaaj domain", async () => {
  const files = [];
  for (const directory of sourceRoots) {
    await collectFiles(join(projectRoot, directory), files);
  }
  files.push(join(projectRoot, ".env.example"), join(projectRoot, "README.md"));

  const findings = [];
  const legacyEmailPattern = /[A-Z0-9._%+-]+@(?:www\.)?rawag\.ir\b|[A-Z0-9._%+-]+@ravaj\.com\b/i;
  for (const file of files) {
    const relativePath = relative(projectRoot, file).replaceAll("\\", "/");
    if (allowedLegacyFiles.has(relativePath)) continue;
    const content = await readFile(file, "utf8");
    if (legacyEmailPattern.test(content)) findings.push(relativePath);
  }

  const emailAndContactPaths = [
    "app/contact/page.tsx",
    "app/error.tsx",
    "app/about/page.tsx",
    "app/api/newsletter/confirm/route.ts",
    "app/api/newsletter/unsubscribe/route.ts",
    "app/terms/terms-data.ts",
    "lib/auth/delivery.ts",
    "lib/admin/approval-service.ts",
    "lib/communications/email.ts",
    "lib/communications/newsletter.ts",
    "lib/communications/referral-invite.ts",
    "lib/data/newsletter-delivery.ts",
    "lib/data/launch-reminder-delivery.ts",
    "lib/notifications/readiness.ts",
    "lib/notifications/web-push.ts",
    ".env.example",
    "README.md",
  ];
  for (const path of emailAndContactPaths) {
    const content = await readFile(join(projectRoot, path), "utf8");
    if (/rawag\.ir|ravaj\.com/i.test(content)) findings.push(path);
  }

  const contactPage = await readFile(join(projectRoot, "app/contact/page.tsx"), "utf8");
  assert.ok(contactPage.includes("support@ravaaj.ir"));
  assert.deepEqual([...new Set(findings)], [], `Legacy email domains remain in production-facing files: ${[...new Set(findings)].join(", ")}`);
});
