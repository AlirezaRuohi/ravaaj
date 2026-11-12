import { list } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import {
  requirePrivateBlobCommandOptions,
  requirePublicBlobCommandOptions,
} from "@/lib/media/blob-config";
import {
  listSupabaseStorageObjects,
  mediaStorageProvider,
  supabaseStoragePathFromPublicUrl,
} from "@/lib/media/supabase-storage";

async function listStore(input: {
  access: "public" | "private";
  prefix: string;
  maximum: number;
}) {
  const provider = mediaStorageProvider();
  const blobs: Array<{
    pathname: string;
    size: number;
    uploadedAt: string;
    url: string;
  }> = [];
  if (provider === "supabase-storage") {
    let offset = 0;
    let hasMore = true;
    while (hasMore && blobs.length < input.maximum) {
      const page = await listSupabaseStorageObjects(
        input.access,
        input.prefix,
        Math.min(1000, input.maximum - blobs.length),
        offset,
      );
      blobs.push(
        ...page.objects.map((blob) => ({
          pathname: blob.pathname,
          size: blob.size,
          uploadedAt: blob.uploadedAt.toISOString(),
          url: blob.url,
        })),
      );
      hasMore = page.hasMore;
      offset = page.nextOffset;
    }
    return blobs;
  }

  const auth =
    input.access === "private"
      ? requirePrivateBlobCommandOptions()
      : requirePublicBlobCommandOptions();
  let cursor: string | undefined;
  do {
    const page = await list({
      ...auth,
      prefix: input.prefix,
      cursor,
      limit: Math.min(1000, input.maximum - blobs.length),
    });
    blobs.push(
      ...page.blobs.map((blob) => ({
        pathname: blob.pathname,
        size: blob.size,
        uploadedAt: blob.uploadedAt.toISOString(),
        url: blob.url,
      })),
    );
    cursor =
      page.hasMore && blobs.length < input.maximum ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

export async function buildMediaInventory(options: {
  maximumBlobs?: number;
} = {}) {
  const maximum = Math.min(
    100_000,
    Math.max(100, options.maximumBlobs ?? 50_000),
  );
  const [publicBlobs, privateBlobs, assets, activeSessions] = await Promise.all([
    listStore({
      access: "public",
      prefix: "uploads/media/",
      maximum,
    }),
    listStore({
      access: "private",
      prefix: "uploads/media/",
      maximum,
    }),
    prisma.mediaAsset.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        pathname: true,
        url: true,
        storageProvider: true,
        storageAccess: true,
        posterUrl: true,
        thumbnailUrl: true,
        size: true,
        sha256: true,
        updatedAt: true,
      },
      orderBy: { id: "asc" },
      take: maximum,
    }),
    prisma.mediaUploadSession.findMany({
      where: {
        status: { in: ["reserved", "uploading", "uploaded", "queued", "processing", "failed"] },
      },
      select: {
        id: true,
        pathname: true,
        status: true,
        expectedBytes: true,
        updatedAt: true,
      },
      take: maximum,
    }),
  ]);
  const blobByPath = new Map(
    [...publicBlobs, ...privateBlobs].map((blob) => [blob.pathname, blob]),
  );
  const variantPath = (value: string | null) => {
    if (!value) return "";
    try {
      return decodeURIComponent(new URL(value).pathname.replace(/^\/+/, ""));
    } catch {
      return "";
    }
  };
  const supabaseAssets = assets.filter(
    (asset) =>
      asset.storageProvider === "supabase-storage" ||
      Boolean(supabaseStoragePathFromPublicUrl(asset.url ?? "")),
  );
  const expectedPaths = new Set([
    ...supabaseAssets.map((asset) => asset.pathname),
    ...supabaseAssets.flatMap((asset) => [
      supabaseStoragePathFromPublicUrl(asset.posterUrl ?? "") ?? variantPath(asset.posterUrl),
      supabaseStoragePathFromPublicUrl(asset.thumbnailUrl ?? "") ?? variantPath(asset.thumbnailUrl),
    ]),
    ...activeSessions.map((session) => session.pathname),
  ].filter(Boolean));
  const missing = [
    ...supabaseAssets.map((asset) => ({
      kind: "asset",
      id: asset.id,
      pathname: asset.pathname,
      expectedBytes: asset.size,
    })),
    ...activeSessions.map((session) => ({
      kind: "session",
      id: session.id,
      pathname: session.pathname,
      expectedBytes: session.expectedBytes,
    })),
  ]
    .filter((item) => {
      const blob = blobByPath.get(item.pathname);
      return !blob || blob.size !== item.expectedBytes;
    })
    .slice(0, 500);
  const orphanBlobs = [...publicBlobs, ...privateBlobs]
    .filter((blob) => !expectedPaths.has(blob.pathname))
    .map((blob) => ({
      pathname: blob.pathname,
      size: blob.size,
      uploadedAt: blob.uploadedAt,
    }))
    .slice(0, 500);
  return {
    generatedAt: new Date().toISOString(),
    truncated:
      publicBlobs.length >= maximum ||
      privateBlobs.length >= maximum ||
      assets.length >= maximum ||
      activeSessions.length >= maximum,
    summary: {
      publicBlobCount: publicBlobs.length,
      publicBlobBytes: publicBlobs.reduce((sum, blob) => sum + blob.size, 0),
      privateBlobCount: privateBlobs.length,
      privateBlobBytes: privateBlobs.reduce((sum, blob) => sum + blob.size, 0),
      assetCount: assets.length,
      activeSessionCount: activeSessions.length,
      missingOrMismatchedCount: missing.length,
      orphanBlobCount: orphanBlobs.length,
    },
    missingOrMismatched: missing,
    orphanBlobs,
    assets: assets.map((asset) => ({
      ...asset,
      updatedAt: asset.updatedAt.toISOString(),
    })),
  };
}
