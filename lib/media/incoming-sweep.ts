import { del, list } from "@vercel/blob";
import { prisma } from "@/lib/db/prisma";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import {
  deleteSupabaseStorageObject,
  listSupabaseStorageObjects,
  mediaStorageProvider,
} from "@/lib/media/supabase-storage";
import {
  abortUploadSession,
  acquireUploadFinalizeLock,
  getUploadSession,
  listStaleUploadSessionIds,
  releaseUploadFinalizeLock,
} from "@/lib/media/upload-session";
import {
  INCOMING_BLOB_PREFIX,
  isValidUploadSessionId,
} from "@/lib/media/upload-policy";
import { reportOperationalError } from "@/lib/observability/operations";

function boundedAgeMinutes() {
  const value = Number(process.env.MEDIA_INCOMING_MAX_AGE_MINUTES);
  return Number.isFinite(value)
    ? Math.min(24 * 60, Math.max(30, Math.floor(value)))
    : 120;
}

function sessionIdFromPathname(pathname: string) {
  if (!pathname.startsWith(INCOMING_BLOB_PREFIX)) return "";
  const name = pathname.slice(INCOMING_BLOB_PREFIX.length).split("/", 1)[0] ?? "";
  const id = name.replace(/\.[a-z0-9]+$/i, "");
  return isValidUploadSessionId(id) ? id : "";
}

export async function sweepIncomingMedia(options: {
  maxAgeMinutes?: number;
  limit?: number;
  deadlineAt?: number;
} = {}) {
  const provider = mediaStorageProvider();
  const privateBlobOptions = provider === "supabase-storage" ? null : requirePrivateBlobCommandOptions();
  const ageMinutes = Math.max(30, options.maxAgeMinutes ?? boundedAgeMinutes());
  const cutoff = Date.now() - ageMinutes * 60 * 1_000;
  const limit = Math.min(Math.max(options.limit ?? 500, 1), 2_000);
  let cursor: string | undefined;
  let checked = 0;
  let deletedBlobs = 0;
  let releasedSessions = 0;
  let incomingBytes = 0;
  let deleteFailures = 0;
  let oldestUploadedAt: Date | null = null;
  let stoppedByDeadline = false;

  do {
    if (options.deadlineAt && Date.now() >= options.deadlineAt) {
      stoppedByDeadline = true;
      break;
    }
    const page =
      provider === "supabase-storage"
        ? await listSupabaseStorageObjects(
            "private",
            INCOMING_BLOB_PREFIX,
            Math.min(1_000, limit - checked),
            Number(cursor) || 0,
          ).then((result) => ({
            objects: result.objects,
            hasMore: result.hasMore,
            cursor: String(result.nextOffset),
          }))
        : await list({
            ...(privateBlobOptions ?? {}),
            prefix: INCOMING_BLOB_PREFIX,
            limit: Math.min(1_000, limit - checked),
            cursor,
          }).then((result) => ({
            objects: result.blobs,
            hasMore: result.hasMore,
            cursor: result.cursor,
          }));
    for (const blob of page.objects) {
      if (checked >= limit) break;
      checked += 1;
      incomingBytes += blob.size;
      if (!oldestUploadedAt || blob.uploadedAt < oldestUploadedAt) {
        oldestUploadedAt = blob.uploadedAt;
      }
      if (blob.uploadedAt.getTime() > cutoff) continue;
      const sessionId = sessionIdFromPathname(blob.pathname);
      const lifecycleLock = sessionId
        ? await acquireUploadFinalizeLock(sessionId)
        : null;
      if (sessionId && !lifecycleLock) continue;

      try {
        let deleted = false;
        try {
          if (provider === "supabase-storage") {
            await deleteSupabaseStorageObject("private", blob.pathname);
          } else {
            if (!privateBlobOptions) throw new Error("Private Blob credentials are missing.");
            await del(blob.pathname, { ...privateBlobOptions });
          }
          deleted = true;
          deletedBlobs += 1;
        } catch (error) {
          deleteFailures += 1;
          console.warn("Incoming sweep could not delete Storage object", blob.pathname, error);
        }
        // Never release a reservation while the corresponding orphan still
        // occupies Storage. A later sweep will retry the delete first.
        if (deleted && sessionId && lifecycleLock) {
          const session = await getUploadSession(sessionId);
          if (session && session.status !== "completed") {
            if (
              await abortUploadSession(sessionId, { lifecycleLock })
            ) {
              releasedSessions += 1;
            }
          }
        }
      } finally {
        if (sessionId && lifecycleLock) {
          await releaseUploadFinalizeLock(sessionId, lifecycleLock);
        }
      }
      if (options.deadlineAt && Date.now() >= options.deadlineAt) {
        stoppedByDeadline = true;
        break;
      }
    }
    cursor = page.hasMore && checked < limit ? page.cursor : undefined;
  } while (cursor && !stoppedByDeadline);

  // Also clean reservations where the client obtained a token but never
  // completed the upload. Always delete (or confirm absence of) the exact
  // reserved pathname before releasing quota; a failed delete must retain it.
  const staleSessionIds = await listStaleUploadSessionIds(cutoff, limit);
  for (const sessionId of staleSessionIds) {
    if (options.deadlineAt && Date.now() >= options.deadlineAt) {
      stoppedByDeadline = true;
      break;
    }
    const lifecycleLock = await acquireUploadFinalizeLock(sessionId);
    if (!lifecycleLock) continue;
    try {
      const session = await getUploadSession(sessionId);
      if (!session) {
        await abortUploadSession(sessionId, { lifecycleLock });
        continue;
      }
      if (session.status === "completed") continue;

      let deletedOrAbsent = false;
      try {
        if (provider === "supabase-storage") {
          await deleteSupabaseStorageObject("private", session.pathname);
        } else {
          if (!privateBlobOptions) throw new Error("Private Blob credentials are missing.");
          await del(session.pathname, { ...privateBlobOptions });
        }
        deletedOrAbsent = true;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/404|not found/i.test(message)) {
          deletedOrAbsent = true;
        } else {
          deleteFailures += 1;
          console.warn(
            "Incoming sweep retained quota because Storage deletion failed",
            session.pathname,
            error,
          );
        }
      }
      if (
        deletedOrAbsent &&
        (await abortUploadSession(sessionId, { lifecycleLock }))
      ) {
        releasedSessions += 1;
      }
    } finally {
      await releaseUploadFinalizeLock(sessionId, lifecycleLock);
    }
  }

  const [config, previousRun] = await Promise.all([
    prisma.mediaRuntimeConfig
      .findUnique({ where: { key: "uploads" } })
      .catch(() => null),
    prisma.cronRun
      .findFirst({
        where: { job: "media-incoming-sweep", ok: true },
        orderBy: { finishedAt: "desc" },
        select: { result: true },
      })
      .catch(() => null),
  ]);
  const previousResult =
    previousRun?.result &&
    typeof previousRun.result === "object" &&
    !Array.isArray(previousRun.result)
      ? (previousRun.result as Record<string, unknown>)
      : {};
  const previousBytes = Number(previousResult.incomingBytes) || 0;
  const configuredLimit = Number(
    config?.privateIncomingMaxBytes ?? BigInt(50 * 1024 * 1024 * 1024),
  );
  const storageNearLimit =
    configuredLimit > 0 && incomingBytes >= configuredLimit * 0.8;
  const abnormalGrowth =
    incomingBytes >= 100 * 1024 * 1024 &&
    previousBytes > 0 &&
    incomingBytes >= previousBytes * 2;
  if (deleteFailures > 0 || storageNearLimit || abnormalGrowth) {
    await reportOperationalError(
      "media:incoming-sweep-health",
      new Error(
        deleteFailures > 0
          ? `${deleteFailures} incoming Storage deletion(s) failed`
          : storageNearLimit
            ? "Private incoming storage is above 80 percent"
            : "Private incoming storage growth doubled since the previous sweep",
      ),
      {
        incomingBytes,
        previousBytes,
        configuredLimit,
        deleteFailures,
        checked,
        deletedBlobs,
      },
    );
  }

  return {
    checked,
    deletedBlobs,
    releasedSessions,
    deleteFailures,
    incomingBytes,
    previousIncomingBytes: previousBytes,
    storageNearLimit,
    abnormalGrowth,
    oldestUploadedAt: oldestUploadedAt?.toISOString() ?? null,
    cutoff: new Date(cutoff).toISOString(),
    stoppedByDeadline,
  };
}
