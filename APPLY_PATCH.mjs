import { existsSync, rmSync } from "node:fs";

for (const path of ["package-lock.json", "tsconfig.tsbuildinfo"]) {
  if (existsSync(path)) {
    rmSync(path, { force: true });
    console.log(`Removed ${path}`);
  }
}
console.log("Deploy typecheck patch applied.");
