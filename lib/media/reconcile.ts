import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isLocalRuntimeUploadUrl, isVercelBlobUrl } from "@/lib/media/public-url";
import { detachMediaReferences } from "@/lib/media/references";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function collectLocalUrls(value: unknown, output: Set<string>) {
  if (typeof value === "string") {
    const url = value.trim();
    if (isLocalRuntimeUploadUrl(url)) output.add(url);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectLocalUrls(item, output);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) collectLocalUrls(item, output);
  }
}

async function collectAllLocalReferences() {
  const urls = new Set<string>();
  const pageSize = 250;

  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.product.findMany({
      select: { coverImage: true, videoUrl: true, gallery: true, metadata: true },
      orderBy: { id: "asc" },
      skip,
      take: pageSize,
    });
    for (const row of rows) collectLocalUrls(row, urls);
    if (rows.length < pageSize) break;
  }

  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.need.findMany({
      select: { metadata: true },
      orderBy: { id: "asc" },
      skip,
      take: pageSize,
    });
    for (const row of rows) collectLocalUrls(row.metadata, urls);
    if (rows.length < pageSize) break;
  }

  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.campaign.findMany({
      select: { metadata: true },
      orderBy: { id: "asc" },
      skip,
      take: pageSize,
    });
    for (const row of rows) collectLocalUrls(row.metadata, urls);
    if (rows.length < pageSize) break;
  }

  for (let skip = 0; ; skip += pageSize) {
    const rows = await prisma.campaignMedia.findMany({
      select: { url: true, posterUrl: true },
      orderBy: { id: "asc" },
      skip,
      take: pageSize,
    });
    for (const row of rows) {
      collectLocalUrls(row.url, urls);
      collectLocalUrls(row.posterUrl, urls);
    }
    if (rows.length < pageSize) break;
  }

  return urls;
}

async function blobIsGone(url: string) {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    return response.status === 404 || response.status === 410;
  } catch {
    return false;
  }
}

async function mapWithConcurrency<T>(items: T[], concurrency: number, task: (item: T) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      await task(items[index]);
    }
  });
  await Promise.all(workers);
}

export async function reconcileBrokenMediaReferences() {
  const [localUrlSet, failureRows] = await Promise.all([
    collectAllLocalReferences(),
    prisma.adminRecord.findMany({
      where: { entity: "incidents", status: "open" },
      orderBy: { updatedAt: "asc" },
      take: 200,
    }),
  ]);

  const reportedBlobUrls = failureRows.flatMap((row) => {
    const data = object(row.data);
    const src = typeof data.src === "string" ? data.src.trim() : "";
    return data.kind === "media_failure" && Number(data.count ?? 0) >= 2 && isVercelBlobUrl(src) ? [src] : [];
  });
  const candidates = Array.from(new Set([...localUrlSet, ...reportedBlobUrls]));
  const result = { checked: candidates.length, detachedUrls: 0, detachedEntities: 0, retained: 0 };

  await mapWithConcurrency(candidates, 5, async (url) => {
    const confirmedBroken = isLocalRuntimeUploadUrl(url) || (isVercelBlobUrl(url) && await blobIsGone(url));
    if (!confirmedBroken) {
      result.retained += 1;
      return;
    }
    const detached = await detachMediaReferences(url);
    result.detachedUrls += 1;
    result.detachedEntities += detached.detached;
    const row = failureRows.find((item) => object(item.data).kind === "media_failure" && object(item.data).src === url);
    if (row) {
      const data = object(row.data);
      await prisma.adminRecord.update({
        where: { id: row.id },
        data: {
          status: "repaired",
          data: {
            ...data,
            status: "repaired",
            detachedReferences: detached.detached,
            repairedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
    }
  });

  return result;
}
