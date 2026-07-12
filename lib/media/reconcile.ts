import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isLocalRuntimeUploadUrl, isVercelBlobUrl } from "@/lib/media/public-url";
import { detachMediaReferences } from "@/lib/media/references";

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

type ReconcileOptions = {
  limit?: number;
  mediaCursor?: string | null;
  deadlineAt?: number;
};

async function collectManagedLocalUrls(
  cursor: string | null,
  limit: number,
) {
  const rows = await prisma.adminRecord.findMany({
    where: {
      entity: "mediaAssets",
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    select: { id: true, data: true },
    orderBy: { id: "asc" },
    take: limit,
  });
  const urls = new Set<string>();
  for (const row of rows) {
    const data = object(row.data);
    for (const candidate of [data.url, data.publicUrl]) {
      const url = typeof candidate === "string" ? candidate.trim() : "";
      if (isLocalRuntimeUploadUrl(url)) urls.add(url);
    }
  }
  return {
    urls,
    nextCursor: rows.length < limit ? null : (rows.at(-1)?.id ?? cursor),
  };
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

async function mapWithConcurrency<T>(
  items: T[],
  concurrency: number,
  task: (item: T) => Promise<void>,
) {
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, Math.max(1, items.length)) },
    async () => {
      while (cursor < items.length) {
        const index = cursor++;
        await task(items[index]);
      }
    },
  );
  await Promise.all(workers);
}

export async function reconcileBrokenMediaReferences(
  options: ReconcileOptions = {},
) {
  const limit = Math.min(Math.max(Math.floor(options.limit ?? 50), 1), 200);
  const deadlineAt = options.deadlineAt ?? Number.POSITIVE_INFINITY;
  const mediaScan = await collectManagedLocalUrls(
    options.mediaCursor ?? null,
    limit,
  );
  const failureRows = await prisma.adminRecord.findMany({
    where: { entity: "incidents", status: "open" },
    orderBy: { updatedAt: "asc" },
    take: limit,
  });
  const localUrlSet = mediaScan.urls;

  const reportedBlobUrls = failureRows.flatMap((row) => {
    const data = object(row.data);
    const src = typeof data.src === "string" ? data.src.trim() : "";
    return data.kind === "media_failure" &&
      Number(data.count ?? 0) >= 2 &&
      isVercelBlobUrl(src)
      ? [src]
      : [];
  });
  const candidates = Array.from(new Set([...localUrlSet, ...reportedBlobUrls])).slice(0, limit);
  const result = {
    checked: candidates.length,
    detachedUrls: 0,
    detachedEntities: 0,
    retained: 0,
  };

  await mapWithConcurrency(candidates, 5, async (url) => {
    if (Date.now() >= deadlineAt) return;
    const confirmedBroken =
      isLocalRuntimeUploadUrl(url) || (isVercelBlobUrl(url) && (await blobIsGone(url)));
    if (!confirmedBroken) {
      result.retained += 1;
      return;
    }
    const detached = await detachMediaReferences(url);
    result.detachedUrls += 1;
    result.detachedEntities += detached.detached;
    const row = failureRows.find(
      (item) => object(item.data).kind === "media_failure" && object(item.data).src === url,
    );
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

  return {
    ...result,
    checkpoint: { mediaCursor: mediaScan.nextCursor },
    budgetExhausted: Date.now() >= deadlineAt,
  };
}
