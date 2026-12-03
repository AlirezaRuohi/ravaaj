import assert from "node:assert/strict";
import { test } from "node:test";
import { BlobNotFoundError, BlobStoreNotFoundError } from "@vercel/blob";
import type { Prisma } from "@prisma/client";
import type { SecureUploadSession } from "./upload-session";
import { inspectIncomingUpload, reconcileExpiredUploadSession, UPLOAD_TOKEN_TTL_MS, uploadIsAwaitingExpiredGrant } from "./open-uploads";

test("only a stale session still waiting for its file is eligible for reconciliation", () => {
  const expired = Date.now() - UPLOAD_TOKEN_TTL_MS - 10 * 60_000;
  assert.equal(uploadIsAwaitingExpiredGrant({ status: "uploading", updatedAt: expired }), true);
  assert.equal(uploadIsAwaitingExpiredGrant({ status: "uploading", updatedAt: Date.now() - UPLOAD_TOKEN_TTL_MS }), false);
  assert.equal(uploadIsAwaitingExpiredGrant({ status: "uploaded", updatedAt: expired }), false);
  assert.equal(uploadIsAwaitingExpiredGrant({
    status: "uploading",
    updatedAt: expired,
    blob: { pathname: "sample.png", url: "https://example.test/sample.png" },
  }), false);
});

test("storage inspection distinguishes a missing object from an inaccessible store", async (t) => {
  const oldStore = process.env.BLOB_PRIVATE_STORE_ID;
  process.env.BLOB_PRIVATE_STORE_ID = "store_test";
  t.after(() => {
    if (oldStore === undefined) delete process.env.BLOB_PRIVATE_STORE_ID;
    else process.env.BLOB_PRIVATE_STORE_ID = oldStore;
  });
  const pathname = "uploads/media/incoming/sample.png";
  const found = {
    pathname,
    url: "https://example.test/sample.png",
    size: 42,
    uploadedAt: new Date(),
    contentType: "image/png",
    contentDisposition: "inline",
    downloadUrl: "https://example.test/sample.png?download=1",
    cacheControl: "no-cache",
    etag: "example",
  };
  assert.equal(await inspectIncomingUpload(pathname, async (target) => {
    assert.equal(target, pathname);
    return found;
  }), found);
  assert.equal(await inspectIncomingUpload(pathname, async () => {
    throw new BlobNotFoundError();
  }), null);
  await assert.rejects(inspectIncomingUpload(pathname, async () => {
    throw new BlobStoreNotFoundError();
  }), BlobStoreNotFoundError);
});

test("expired uploads keep received files and release empty reservations atomically", async () => {
  const id = "test-upload";
  const userId = "test-user";
  const pathname = "uploads/media/incoming/test-upload.png";
  const url = "https://example.test/test-upload.png";
  const session: SecureUploadSession = {
    version: 2, id, userId, pathname, originalName: "test.png",
    mimeType: "image/png", expectedBytes: 42,
    metadata: {
      kind: "image", usage: "cover", entityType: "user", entityId: "self",
      title: "", altText: "", caption: "", tags: "",
    },
    reservation: { id: "quota", reservationKey: id, userId, ipHash: "test", bytes: 42 },
    status: "uploading", createdAt: 0, updatedAt: Date.now() - 30 * 60_000,
  };
  const file = {
    pathname, url, size: 42, uploadedAt: new Date(), contentType: "image/png",
    contentDisposition: "inline", downloadUrl: url, cacheControl: "no-cache", etag: "test",
  };
  const calls: string[] = [];
  let canRelease = true;
  let sessionStatus = "uploading";
  let quotaStatus = "reserved";
  const deps: NonNullable<Parameters<typeof reconcileExpiredUploadSession>[3]> = {
    acquireUploadFinalizeLock: async () => "00000000-0000-4000-8000-000000000001",
    releaseUploadFinalizeLock: async () => { calls.push("unlock"); },
    getUploadSession: async () => session,
    inspectIncomingUpload: async () => file,
    markUploadSessionUploaded: async (input) => {
      assert.deepEqual(input, { id, pathname, url, contentType: "image/png" });
      calls.push("preserve");
      return true;
    },
    withSerializableUploadTransaction: async (operation) => {
      calls.push("transaction");
      let nextSession = sessionStatus;
      let nextQuota = quotaStatus;
      const tx = {
        mediaUploadSession: { updateMany: async (args: Prisma.MediaUploadSessionUpdateManyArgs) => {
          assert.equal(args.where?.userId, userId);
          assert.equal(args.where?.blobUrl, null);
          assert.deepEqual(args.where?.updatedAt, new Date(session.updatedAt));
          assert.equal(args.data.errorCode, "upload_expired");
          nextSession = "rejected";
          return { count: 1 };
        } },
        mediaQuotaLedger: { updateMany: async (args: Prisma.MediaQuotaLedgerUpdateManyArgs) => {
          assert.deepEqual(args.where, { sessionId: id, userId, status: "reserved" });
          assert.equal(args.data.status, "released");
          if (canRelease) nextQuota = "released";
          return { count: canRelease ? 1 : 0 };
        } },
      } as unknown as Prisma.TransactionClient;
      const result = await operation(tx);
      sessionStatus = nextSession;
      quotaStatus = nextQuota;
      return result;
    },
  };

  assert.equal(await reconcileExpiredUploadSession(id, userId, undefined, deps), false);
  assert.deepEqual(calls.splice(0), ["preserve", "unlock"]);
  assert.equal(await reconcileExpiredUploadSession(id, "other-user", undefined, deps), false);
  assert.deepEqual(calls.splice(0), ["unlock"]);

  deps.inspectIncomingUpload = async () => { throw new BlobStoreNotFoundError(); };
  await assert.rejects(reconcileExpiredUploadSession(id, userId, undefined, deps), BlobStoreNotFoundError);
  assert.deepEqual(calls.splice(0), ["unlock"]);

  deps.inspectIncomingUpload = async () => null;
  canRelease = false;
  await assert.rejects(reconcileExpiredUploadSession(id, userId, undefined, deps), /upload_quota_release_conflict/);
  assert.deepEqual([sessionStatus, quotaStatus], ["uploading", "reserved"]);
  assert.deepEqual(calls.splice(0), ["transaction", "unlock"]);

  canRelease = true;
  assert.equal(await reconcileExpiredUploadSession(id, userId, undefined, deps), true);
  assert.deepEqual([sessionStatus, quotaStatus], ["rejected", "released"]);
  assert.deepEqual(calls, ["transaction", "unlock"]);
});
