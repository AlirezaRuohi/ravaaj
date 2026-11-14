import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const server = path.join(root, ".next/server");
async function* traces(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* traces(file);
    else if (entry.name.endsWith(".nft.json")) yield file;
  }
}

const sizes = new Map();
const selected = new Set([
  "app/page.js.nft.json", "app/products/page.js.nft.json", "app/hamrahi/page.js.nft.json",
  "app/api/media/private/[id]/route.js.nft.json", "app/api/upload/route.js.nft.json",
]);
let count = 0;
for await (const trace of traces(server)) {
  const { files } = JSON.parse(await readFile(trace, "utf8"));
  let bytes = 0;
  let usesPrisma = false;
  let hasNativeEngine = false;
  for (const relative of files) {
    const file = path.resolve(path.dirname(trace), relative);
    const portable = file.replaceAll("\\", "/");
    if (/\/@prisma\/client\/runtime\/query_.*\.wasm-base64\./.test(portable)) {
      throw new Error(`Unused Prisma WASM engine leaked into ${path.relative(server, trace)}: ${relative}`);
    }
    if (portable.includes("/node_modules/.prisma/client/")) usesPrisma = true;
    if (/\/libquery_engine-[^/]+\.(?:so\.node|dylib\.node)$|\/query_engine-[^/]+\.dll\.node$/.test(portable)) hasNativeEngine = true;
    if (!sizes.has(file)) sizes.set(file, (await stat(file)).size);
    bytes += sizes.get(file);
  }
  if (usesPrisma && !hasNativeEngine) {
    throw new Error(`Native Prisma engine missing from ${path.relative(server, trace)}`);
  }
  count++;
  const name = path.relative(server, trace).replaceAll("\\", "/");
  if (selected.has(name)) console.log(`[function-trace] ${name}: ${(bytes / 1024 / 1024).toFixed(2)} MiB, ${files.length} files`);
}
if (!count) throw new Error("No Next.js server traces found after the build");
console.log(`[function-trace] Checked ${count} traces; native Prisma engines retained, unused WASM engines absent.`);
// Trace sizes are diagnostic dependency sizes, not Vercel's billed storage total.
