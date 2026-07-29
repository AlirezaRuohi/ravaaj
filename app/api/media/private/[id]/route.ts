import { readFile } from "fs/promises";
import path from "path";
import { get } from "@vercel/blob";
import { getManagedMediaById } from "@/lib/admin/media-management";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { getSessionUserId } from "@/lib/auth/session";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function safeLocalPath(storagePath: string) {
  const root = path.join(process.cwd(), ".data", "media-private");
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) return null;
  const full = path.join(root, normalized);
  return full.startsWith(root) ? full : null;
}

function responseHeaders(record: Record<string, unknown>, size?: number) {
  const headers = new Headers({
    "Content-Type": text(record.mimeType) || "application/octet-stream",
    "Cache-Control": "private, no-store, max-age=0",
    "Content-Disposition": `inline; filename="${text(record.storedName).replace(/["\\]/g, "-") || "media"}"`,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  if (size !== undefined) headers.set("Content-Length", String(size));
  return headers;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const [userId, admin, record] = await Promise.all([
    getSessionUserId(),
    getAdminSession(),
    getManagedMediaById(decodeURIComponent(id)),
  ]);
  if (!record || text(record.storageAccess) !== "private") {
    return new Response("Not found", { status: 404 });
  }
  if (text(record.status) === "removed") {
    return new Response("Not found", { status: 404 });
  }

  const uploader = text(record.uploaderUserId ?? record.uploadedById);
  const ownerType = text(record.ownerType ?? record.entityType);
  const ownerId = text(record.ownerId ?? record.entityId);
  const allowed = Boolean(
    admin ||
      (userId && uploader === userId) ||
      (userId && ownerType === "user" && ownerId === userId),
  );
  if (!allowed) return new Response("Forbidden", { status: 403 });

  const pathname = text(record.pathname ?? record.storagePath);
  if (!pathname) return new Response("Not found", { status: 404 });

  if (text(record.storageProvider) === "local") {
    const full = safeLocalPath(pathname);
    if (!full) return new Response("Not found", { status: 404 });
    try {
      const body = await readFile(full);
      return new Response(Uint8Array.from(body), {
        status: 200,
        headers: responseHeaders(record, body.length),
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  const blob = await get(pathname, {
    access: "private",
    ...requirePrivateBlobCommandOptions(),
    useCache: false,
    abortSignal: AbortSignal.timeout(30_000),
  });
  if (!blob || blob.statusCode !== 200) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(blob.stream, {
    status: 200,
    headers: responseHeaders(record, blob.blob.size),
  });
}
