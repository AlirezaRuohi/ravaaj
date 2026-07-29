import { list } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import {
  requirePrivateBlobCommandOptions,
  requirePublicBlobCommandOptions,
} from "@/lib/media/blob-config";

async function listStore(input: {
  access: "public" | "private";
  prefix: string;
  maximum: number;
}) {
  const auth =
    input.access === "private"
      ? requirePrivateBlobCommandOptions()
      : requirePublicBlobCommandOptions();
  let cursor: string | undefined;
  const blobs: Array<{
    pathname: string;
    size: number;
    uploadedAt: string;
    url: string;
  }> = [];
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
  const expectedPaths = new Set([
    ...assets.map((asset) => asset.pathname),
    ...assets.flatMap((asset) => [
      variantPath(asset.posterUrl),
      variantPath(asset.thumbnailUrl),
    ]),
    ...activeSessions.map((session) => session.pathname),
  ].filter(Boolean));
  const missing = [
    ...assets.map((asset) => ({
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
