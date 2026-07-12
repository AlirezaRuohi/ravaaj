import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const projectRoot = process.cwd();
const manifestPath = path.join(projectRoot, "PATCH-MANIFEST.json");
let manifest;
try {
  manifest = JSON.parse(await readFile(manifestPath, "utf8"));
} catch {
  console.error("PATCH-MANIFEST.json در ریشه پروژه پیدا نشد. فایل ZIP را ابتدا روی ریشه پروژه Extract کنید.");
  process.exit(1);
}

for (const relativePath of manifest.deletedFiles ?? []) {
  const target = path.resolve(projectRoot, relativePath);
  const relative = path.relative(projectRoot, target);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Unsafe deletion path: ${relativePath}`);
  }
  await rm(target, { force: true, recursive: false });
  console.log(`Deleted: ${relativePath}`);
}

console.log("Patch cleanup completed. Yarn lock is the authoritative lockfile.");
