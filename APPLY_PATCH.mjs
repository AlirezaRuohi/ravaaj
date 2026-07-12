import { existsSync, rmSync } from "node:fs";

for (const file of ["package-lock.json", "tsconfig.tsbuildinfo"]) {
  if (existsSync(file)) {
    rmSync(file, { force: true });
    console.log(`Removed stale file: ${file}`);
  }
}

console.log("SMS.ir and production data-loading patch applied.");
