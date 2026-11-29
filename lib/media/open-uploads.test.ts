import assert from "node:assert/strict";
import { test } from "node:test";
import { BlobNotFoundError, BlobStoreNotFoundError } from "@vercel/blob";
import { inspectIncomingUpload, UPLOAD_TOKEN_TTL_MS, uploadIsAwaitingExpiredGrant } from "./open-uploads";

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
