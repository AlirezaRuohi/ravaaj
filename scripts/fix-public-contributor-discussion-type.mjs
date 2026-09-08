import fs from "node:fs";

const file = "lib/data/products.ts";
let source = fs.readFileSync(file, "utf8");
const before = "    entitySlug: product.slug ?? slug,";
const after = "    entitySlug: slug,";
if (!source.includes(before)) throw new Error("Expected product discussion contributor slug target was not found");
source = source.replace(before, after);
fs.writeFileSync(file, source);
console.log("Contributor discussion entity slug fixed.");
