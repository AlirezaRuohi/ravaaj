import assert from "node:assert/strict";
import test from "node:test";
import { recoverStaleUploadSession } from "./upload-recovery";
import type { SecureUploadSession } from "./upload-session";

function session(status: SecureUploadSession["status"] = "queued"): SecureUploadSession {
  return {
    version: 2,
    id: "123e4567-e89b-42d3-a456-426614174000",
    userId: "user-1",
    pathname: "uploads/media/incoming/test.png",
    originalName: "test.png",
    mimeType: "image/png",
    expectedBytes: 3,
    metadata: { kind: "image", usage: "gallery", entityType: "user", entityId: "self", title: "", altText: "", caption: "", tags: "" },
    reservation: { id: "quota-1", reservationKey: "test", userId: "user-1", ipHash: "hash", bytes: 3 },
    status,
    createdAt: Date.now() - 60_000,
    updatedAt: Date.now() - 30_000,
  };
}

test("stale recovery calls the finalizer and returns the durable completed session", async () => {
  const before = session();
  const completed = { ...before, status: "completed" as const, result: { ok: true } };
  let calls = 0;
  const result = await recoverStaleUploadSession(before, {
    finalize: async () => { calls += 1; return Response.json({ ok: true }); },
    refresh: async () => completed,
  });
  assert.equal(calls, 1);
  assert.equal(result.session, completed);
  assert.equal(result.failure, undefined);
});

test("temporary storage errors retain the real session status and retryability", async () => {
  const before = session("uploaded");
  const result = await recoverStaleUploadSession(before, {
    finalize: async () => Response.json({ code: "image_save_failed", retryable: true }, { status: 500 }),
    refresh: async () => before,
  });
  assert.equal(result.session.status, "uploaded");
  assert.equal(result.failure?.retryable, true);
  assert.equal(result.failure?.code, "image_save_failed");
});

test("an active finalization lock does not fail the upload", async () => {
  const before = session("processing");
  const result = await recoverStaleUploadSession(before, {
    finalize: async () => Response.json({ code: "busy" }, { status: 409 }),
    refresh: async () => before,
  });
  assert.equal(result.session, before);
  assert.equal(result.failure, undefined);
});

test("terminal and recently updated sessions are not finalized again", async () => {
  for (const before of [session("completed"), session("rejected"), session("failed"), { ...session(), updatedAt: Date.now() }]) {
    const unexpected = async (): Promise<never> => { throw new Error("unexpected recovery"); };
    const result = await recoverStaleUploadSession(before, { finalize: unexpected, refresh: unexpected });
    assert.equal(result.session, before);
    assert.equal(result.failure, undefined);
  }
});

test("recovery never returns a refreshed session owned by another user", async () => {
  const before = session();
  const result = await recoverStaleUploadSession(before, {
    finalize: async () => Response.json({ ok: true }),
    refresh: async () => ({ ...before, userId: "other-user" }),
  });
  assert.equal(result.session, before);
});
