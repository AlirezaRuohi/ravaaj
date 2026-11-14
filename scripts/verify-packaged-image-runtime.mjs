import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

export async function verifyPackagedImageRuntime(trace) {
  const { files } = JSON.parse(await readFile(trace, "utf8"));
  const directory = await mkdtemp(path.join(tmpdir(), "rawag-image-runtime-"));
  try {
    let copied = 0;
    for (const relative of files) {
      const source = path.resolve(path.dirname(trace), relative);
      const portable = source.replaceAll("\\", "/");
      const marker = portable.lastIndexOf("/node_modules/");
      if (marker < 0) continue;
      const local = portable.slice(marker + 1);
      if (!/^node_modules\/(?:sharp\/|@img\/|semver\/|detect-libc\/)/.test(local)) continue;
      const destination = path.join(directory, local);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(source, destination);
      copied++;
    }
    const require = createRequire(path.join(directory, "smoke.cjs"));
    // Resolve only from the traced packages, without the build's node_modules.
    const sharp = require("sharp");
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#8844cc" } }).png().toBuffer();
    const webp = await sharp(png).rotate().webp().toBuffer();
    const metadata = await sharp(webp).metadata();
    if (metadata.format !== "webp" || metadata.width !== 2 || metadata.height !== 2) throw new Error("Packaged image encode/decode failed");
    console.log(`[function-trace] Packaged image encode/decode passed (${copied} traced files).`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
