import { writeFile } from "fs/promises";
import path from "path";
import { buildMediaInventory } from "@/lib/media/inventory";

const output = path.resolve(
  process.argv.find((argument) => argument.startsWith("--output="))?.slice(9) ??
    `media-inventory-${new Date().toISOString().slice(0, 10)}.json`,
);
const inventory = await buildMediaInventory();
await writeFile(output, `${JSON.stringify(inventory, null, 2)}\n`, {
  encoding: "utf8",
  flag: "wx",
});
console.log(output);
if (inventory.summary.missingOrMismatchedCount > 0) process.exitCode = 2;
