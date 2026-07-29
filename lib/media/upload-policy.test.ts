import assert from "node:assert/strict";
import test from "node:test";
import {
  IMAGE_UPLOAD_MAX_BYTES,
  incomingPathnameFor,
  isPrivateMediaUsage,
  mediaUploadPolicyError,
  policyForMime,
} from "@/lib/media/upload-policy";
import {
  expectedIncomingPathname,
  parseSecureClientUploadPayload,
} from "@/lib/media/upload-request";

const SESSION_ID = "8b7a1f34-1f9a-4c1b-8d80-dde94343df45";

test("GIF and PDF are rejected before token generation", () => {
  assert.match(
    mediaUploadPolicyError({ mimeType: "image/gif", bytes: 100 }) ?? "",
    /GIF/,
  );
  assert.match(
    mediaUploadPolicyError({ mimeType: "application/pdf", bytes: 100 }) ?? "",
    /PDF/,
  );
});

test("image policy applies a hard byte ceiling", () => {
  assert.equal(
    mediaUploadPolicyError({
      mimeType: "image/png",
      bytes: IMAGE_UPLOAD_MAX_BYTES,
    }),
    null,
  );
  assert.match(
    mediaUploadPolicyError({
      mimeType: "image/png",
      bytes: IMAGE_UPLOAD_MAX_BYTES + 1,
    }) ?? "",
    /حداکثر/,
  );
});

test("incoming path is server-verifiable and session scoped", () => {
  const policy = policyForMime("image/jpeg");
  assert.ok(policy);
  assert.equal(
    incomingPathnameFor(SESSION_ID, policy),
    `uploads/media/incoming/${SESSION_ID}.jpg`,
  );
});

test("client payload is normalized and produces the exact expected path", () => {
  const parsed = parseSecureClientUploadPayload(
    JSON.stringify({
      sessionId: SESSION_ID,
      expectedBytes: 1_024,
      mimeType: "image/jpeg",
      originalName: "../avatar.jpg",
      kind: "image",
      metadata: {
        usage: "avatar",
        entityType: "user",
        entityId: "self",
        title: "Avatar",
      },
    }),
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.originalName, "avatar.jpg");
  assert.equal(parsed.data.metadata.usage, "avatar");
  assert.equal(
    expectedIncomingPathname(parsed.data),
    `uploads/media/incoming/${SESSION_ID}.jpg`,
  );
});

test("evidence is private while public product media is not", () => {
  assert.equal(isPrivateMediaUsage("evidence"), true);
  assert.equal(isPrivateMediaUsage("cover"), false);
});
