import "dotenv/config";
import { Prisma, PrismaClient } from "@prisma/client";
import { isDeploySafeMediaUrl, isLocalRuntimeUploadUrl } from "../lib/media/public-url";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");
const probeCache = new Map<string, Promise<{ ok: boolean; status: number | string }>>();

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function galleryUrls(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => object(item)).map((item) => text(item.src) || text(item.url)).filter(Boolean);
}

function scrubBroken(value: unknown, broken: Set<string>): unknown {
  if (typeof value === "string") return broken.has(value.trim()) ? undefined : value;
  if (Array.isArray(value)) return value.map((item) => scrubBroken(item, broken)).filter((item) => item !== undefined && item !== null);
  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      const clean = scrubBroken(item, broken);
      if (clean !== undefined) next[key] = clean;
    }
    return next;
  }
  return value;
}

async function probe(rawUrl: string) {
  const url = rawUrl.trim();
  if (!isDeploySafeMediaUrl(url, true)) return { ok: false, status: isLocalRuntimeUploadUrl(url) ? "local-runtime-url" : "unsafe-url" };
  if (url.startsWith("/")) return { ok: true, status: "bundled-public-asset" };
  const known = probeCache.get(url);
  if (known) return known;
  const promise = (async () => {
    try {
      const head = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(8_000), cache: "no-store" });
      if (head.ok) return { ok: true, status: head.status };
      if (![403, 405].includes(head.status)) return { ok: false, status: head.status };
      const get = await fetch(url, { method: "GET", headers: { Range: "bytes=0-0" }, redirect: "follow", signal: AbortSignal.timeout(8_000), cache: "no-store" });
      return { ok: get.ok || get.status === 206, status: get.status };
    } catch (error) {
      return { ok: false, status: error instanceof Error ? error.name : "network-error" };
    }
  })();
  probeCache.set(url, promise);
  return promise;
}

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, slug: true, title: true, coverImage: true, gallery: true, metadata: true },
    orderBy: { updatedAt: "desc" },
  });
  const report: Array<Record<string, unknown>> = [];

  for (const product of products) {
    const meta = object(product.metadata);
    const candidates = Array.from(new Set([
      text(product.coverImage), text(meta.coverImage), text(meta.cover), text(meta.image),
      ...galleryUrls(product.gallery), ...galleryUrls(meta.gallery),
    ].filter(Boolean)));
    const results = await Promise.all(candidates.map(async (url) => ({ url, ...(await probe(url)) })));
    const broken = new Set(results.filter((item) => !item.ok).map((item) => item.url));
    if (!broken.size) continue;
    const fallback = results.find((item) => item.ok)?.url || null;
    report.push({ slug: product.slug, title: product.title, broken: results.filter((item) => !item.ok), fallback });
    if (!apply) continue;

    const cleanGallery = scrubBroken(product.gallery, broken) as unknown[];
    const cleanMeta = object(scrubBroken(meta, broken));
    if (fallback) {
      cleanMeta.coverImage = fallback;
      cleanMeta.cover = fallback;
      cleanMeta.image = fallback;
    } else {
      delete cleanMeta.coverImage;
      delete cleanMeta.cover;
      delete cleanMeta.image;
    }
    await prisma.product.update({
      where: { id: product.id },
      data: {
        coverImage: fallback,
        gallery: cleanGallery as Prisma.InputJsonValue,
        metadata: cleanMeta as Prisma.InputJsonValue,
      },
    });
  }

  console.log(JSON.stringify({ mode: apply ? "repair" : "audit", checkedProducts: products.length, affectedProducts: report.length, report }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
