import { readFile } from "node:fs/promises";
import path from "node:path";

/** Local uploads are a development fallback, never deployment assets. */
export async function readLocalPrivateMedia(storagePath: string): Promise<Buffer | null> {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") return null;

  const root = path.join(process.cwd(), ".data", "media-private");
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) return null;
  const full = path.join(root, normalized);
  if (!full.startsWith(`${root}${path.sep}`)) return null;

  try {
    // Runtime-created development uploads must not make Turbopack trace the
    // project (including public assets) into the deployed Function bundle.
    return await readFile(/* turbopackIgnore: true */ full);
  } catch {
    return null;
  }
}
