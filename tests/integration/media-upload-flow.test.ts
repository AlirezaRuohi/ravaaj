import assert from "node:assert/strict";
import test from "node:test";
import {
  authorizeUploadToken,
  handleVerifiedUploadCallback,
  processQueuedUpload,
  queueVerifiedUpload,
  type UploadBlobDescriptor,
} from "../../lib/media/upload-flow";
import {
  resolveTemporaryMediaOwner,
} from "../../lib/admin/media-management";
import { decideUserMediaOwnerAccess } from "../../lib/media/ownership-policy";
import type { SecureUploadSession } from "../../lib/media/upload-session";

function createFakeOidcEnvironment() {
  const log: string[] = [];
  let quotaReservations = 0;
  let session: SecureUploadSession | null = null;
  let incoming: UploadBlobDescriptor | null = null;
  let finalMedia: Record<string, unknown> | null = null;

  const createSession = async () => {
    if (session) {
      log.push("session-reused");
      return { ok: true as const, session, reused: true };
    }
    quotaReservations += 1;
    log.push("quota-reserved");
    session = {
      version: 2,
      id: "123e4567-e89b-42d3-a456-426614174000",
      userId: "user-1",
      pathname:
        "uploads/media/incoming/123e4567-e89b-42d3-a456-426614174000.png",
      originalName: "photo.png",
      mimeType: "image/png",
      expectedBytes: 3,
      metadata: {
        kind: "image",
        usage: "cover",
        entityType: "user",
        entityId: "self",
        title: "",
        altText: "",
        caption: "",
        tags: "",
      },
      reservation: {
        id: "quota-1",
        reservationKey: "123e4567-e89b-42d3-a456-426614174000",
        userId: "user-1",
        ipHash: "hash",
        bytes: 3,
      },
      status: "reserved",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    log.push("session-created");
    return { ok: true as const, session, reused: false };
  };

  return {
    log,
    createSession,
    quotaReservations: () => quotaReservations,
    issueToken: async () => {
      assert.ok(session, "session must exist before token issuance");
      log.push("signed-token-issued");
      return "signed-token";
    },
    putIncoming() {
      assert.ok(session);
      incoming = {
        pathname: session.pathname,
        url: "https://private.example/incoming",
        contentType: "image/png",
        size: 3,
      };
      log.push("presigned-upload");
    },
    callback: () =>
      handleVerifiedUploadCallback({
        sessionId: session!.id,
        blob: incoming!,
        markUploaded: async () => {
          session = { ...session!, status: "uploaded", blob: incoming! };
          log.push("callback-verified");
          return true;
        },
        deleteIncoming: async () => {
          incoming = null;
        },
      }),
    queue: () =>
      queueVerifiedUpload({
        session: session!,
        inspectIncoming: async () => incoming,
        enqueue: async () => {
          session = { ...session!, status: "queued" };
          log.push("job-queued");
          return { id: "job-1" };
        },
        deleteIncoming: async () => {
          incoming = null;
        },
        reject: async () => {
          session = { ...session!, status: "rejected" };
        },
      }),
    process: () =>
      processQueuedUpload({
        session: session!,
        readAndProcess: async () => {
          log.push("worker-processed");
          return { bytes: 2, sha256: "safe" };
        },
        saveFinalMedia: async () => {
          finalMedia = { id: "MED-SAFE", url: "https://public.example/final.webp" };
          log.push("final-media-saved");
          return finalMedia;
        },
        complete: async () => {
          session = {
            ...session!,
            status: "completed",
            result: { ok: true, media: finalMedia! },
          };
          log.push("session-completed");
          return true;
        },
        deleteIncoming: async () => {
          incoming = null;
          log.push("incoming-deleted");
        },
      }),
    session: () => session,
    incoming: () => incoming,
  };
}

test("fake OIDC adapter exercises the complete private-to-final flow", async () => {
  const fake = createFakeOidcEnvironment();
  const authorization = await authorizeUploadToken({
    createSession: fake.createSession,
    issueToken: fake.issueToken,
  });
  assert.equal(authorization.ok, true);
  fake.putIncoming();
  assert.equal(await fake.callback(), true);
  const queued = await fake.queue();
  assert.equal(queued.ok, true);
  const saved = await fake.process();
  assert.deepEqual(saved, {
    id: "MED-SAFE",
    url: "https://public.example/final.webp",
  });
  assert.equal(fake.session()?.status, "completed");
  assert.equal(fake.incoming(), null);
  assert.deepEqual(fake.log, [
    "quota-reserved",
    "session-created",
    "signed-token-issued",
    "presigned-upload",
    "callback-verified",
    "job-queued",
    "worker-processed",
    "final-media-saved",
    "session-completed",
    "incoming-deleted",
  ]);
});

test("retry reuses the session and never reserves quota twice", async () => {
  const fake = createFakeOidcEnvironment();
  await authorizeUploadToken({
    createSession: fake.createSession,
    issueToken: fake.issueToken,
  });
  await authorizeUploadToken({
    createSession: fake.createSession,
    issueToken: fake.issueToken,
  });
  assert.equal(fake.quotaReservations(), 1);
  assert.equal(fake.log.filter((item) => item === "signed-token-issued").length, 2);
});

test("self binds to the authenticated user and foreign user ownership is denied", () => {
  assert.deepEqual(
    resolveTemporaryMediaOwner({
      ownerType: "user",
      ownerId: "self",
      userId: "real-user",
    }),
    { ownerType: "user", ownerId: "real-user" },
  );
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "user",
      requestedOwnerId: "other-user",
      userId: "real-user",
    }),
    {
      ok: false,
      status: 403,
      error: "اجازه اتصال رسانه به حساب کاربر دیگری را نداری.",
    },
  );
});
