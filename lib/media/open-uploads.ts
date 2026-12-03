import { BlobNotFoundError, head } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import {
  acquireUploadFinalizeLock,
  getUploadSession,
  markUploadSessionUploaded,
  releaseUploadFinalizeLock,
  type SecureUploadSession,
} from "@/lib/media/upload-session";
import {
  openMediaUploadLimit,
  withSerializableUploadTransaction,
} from "@/lib/media/upload-quota";

export const UPLOAD_TOKEN_TTL_MS = 15 * 60_000;
const UPLOAD_TOKEN_GRACE_MS = 5 * 60_000;
const WAITING_FOR_BLOB = ["reserved", "uploading"];
const READY_TO_RESUME = ["uploaded", "queued", "processing"];

function expiredGrantCutoff() {
  return new Date(Date.now() - UPLOAD_TOKEN_TTL_MS - UPLOAD_TOKEN_GRACE_MS);
}

export function uploadIsAwaitingExpiredGrant(
  session: Pick<SecureUploadSession, "blob" | "status" | "updatedAt">,
) {
  return !session.blob &&
    WAITING_FOR_BLOB.includes(session.status) &&
    session.updatedAt <= expiredGrantCutoff().getTime();
}

// Only a definitive object-level miss authorizes releasing the reservation.
// An authentication, network or store error leaves the reservation intact.
export async function inspectIncomingUpload(
  pathname: string,
  inspect = head,
) {
  try {
    return await inspect(pathname, {
      ...requirePrivateBlobCommandOptions(),
      abortSignal: AbortSignal.timeout(3_000),
    });
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
}

const reconciliationDependencies = {
  acquireUploadFinalizeLock,
  releaseUploadFinalizeLock,
  getUploadSession,
  inspectIncomingUpload,
  markUploadSessionUploaded,
  withSerializableUploadTransaction,
};

export async function reconcileExpiredUploadSession(
  id: string,
  userId: string,
  lifecycleLock?: string,
  deps = reconciliationDependencies,
) {
  const lock = lifecycleLock ?? await deps.acquireUploadFinalizeLock(id);
  if (!lock) return false;
  try {
    const session = await deps.getUploadSession(id);
    if (!session || session.userId !== userId || !uploadIsAwaitingExpiredGrant(session)) return false;

    const incoming = await deps.inspectIncomingUpload(session.pathname);
    if (incoming) {
      if (incoming.pathname === session.pathname) {
        await deps.markUploadSessionUploaded({
          id,
          pathname: incoming.pathname,
          url: incoming.url,
          contentType: incoming.contentType,
        });
      }
      return false;
    }

    return await deps.withSerializableUploadTransaction(async (tx) => {
      const ended = await tx.mediaUploadSession.updateMany({
        where: {
          id,
          userId,
          status: { in: WAITING_FOR_BLOB },
          updatedAt: new Date(session.updatedAt),
          uploadedAt: null,
          blobUrl: null,
          quotaLedger: { is: { status: "reserved" } },
        },
        data: {
          status: "rejected",
          rejectedAt: new Date(),
          errorCode: "upload_expired",
          errorMessage: "مهلت ارسال فایل تمام شد. دوباره فایل را انتخاب کن.",
        },
      });
      if (!ended.count) return false;
      const released = await tx.mediaQuotaLedger.updateMany({
        where: { sessionId: id, userId, status: "reserved" },
        data: { status: "released", releasedAt: new Date() },
      });
      if (released.count !== 1) throw new Error("upload_quota_release_conflict");
      return true;
    });
  } finally {
    if (!lifecycleLock) await deps.releaseUploadFinalizeLock(id, lock);
  }
}

export async function reconcileExpiredUploadsForUser(userId: string) {
  const sessions = await prisma.mediaUploadSession.findMany({
    where: {
      userId,
      status: { in: WAITING_FOR_BLOB },
      updatedAt: { lte: expiredGrantCutoff() },
      uploadedAt: null,
      blobUrl: null,
      quotaLedger: { is: { status: "reserved" } },
    },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: 20,
  });
  const checks = await Promise.allSettled(
    sessions.map(({ id }) => reconcileExpiredUploadSession(id, userId)),
  );
  if (checks.some((check) => check.status === "rejected")) {
    console.warn("Some expired upload reservations could not be verified");
  }
}

export async function getOpenUploadState(userId: string) {
  const [count, rows] = await Promise.all([
    prisma.mediaQuotaLedger.count({ where: { userId, status: "reserved" } }),
    prisma.mediaUploadSession.findMany({
      where: { userId, quotaLedger: { is: { status: "reserved" } } },
      select: { id: true, originalName: true, status: true, metadata: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  return {
    atCapacity: count >= openMediaUploadLimit(),
    uploads: rows.map((row) => {
      const meta = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? row.metadata : {};
      return {
        sessionId: row.id,
        fileName: row.originalName,
        usage: typeof meta.usage === "string" ? meta.usage : "",
        temporaryOwner: meta.entityType === "user" && meta.entityId === "self",
        canResume: READY_TO_RESUME.includes(row.status),
      };
    }),
  };
}
