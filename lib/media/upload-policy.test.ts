import assert from "node:assert/strict";
import test from "node:test";
import {
  IMAGE_UPLOAD_MAX_BYTES,
  PUBLIC_PROFILE_AVATAR_MAX_BYTES,
  incomingPathnameFor,
  isPrivateMediaUsage,
  normalizeSecureUsage,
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


test("public identity uploads allow PNG and WebP only within 2 MB", () => {
  for (const mimeType of ["image/png", "image/webp"]) {
    assert.equal(mediaUploadPolicyError({
      mimeType, bytes: PUBLIC_PROFILE_AVATAR_MAX_BYTES, usage: "public_avatar",
    }), null);
    assert.match(mediaUploadPolicyError({
      mimeType, bytes: PUBLIC_PROFILE_AVATAR_MAX_BYTES + 1, usage: "public_avatar",
    }) ?? "", /۲ مگابایت/);
  }
  assert.match(mediaUploadPolicyError({
    mimeType: "image/jpeg", bytes: 100, usage: "public_avatar",
  }) ?? "", /PNG یا WebP/);
  assert.equal(mediaUploadPolicyError({
    mimeType: "image/jpeg", bytes: 100, usage: "avatar",
  }), null);
});

test("server upload reservation cannot bypass public identity image policy", () => {
  const body = (mimeType: string, expectedBytes: number) => JSON.stringify({
    sessionId: SESSION_ID,
    expectedBytes,
    mimeType,
    kind: "image",
    originalName: "public-avatar.webp",
    metadata: { usage: "public_avatar", entityType: "user", entityId: "self" },
  });
  assert.equal(parseSecureClientUploadPayload(body("image/webp", 100)).ok, true);
  assert.equal(parseSecureClientUploadPayload(body("image/jpeg", 100)).ok, false);
  assert.equal(parseSecureClientUploadPayload(body("image/png", PUBLIC_PROFILE_AVATAR_MAX_BYTES + 1)).ok, false);
});


test("legacy product upload labels normalize to the canonical media usage", () => {
  assert.equal(normalizeSecureUsage("product-cover", "image"), "cover");
  assert.equal(normalizeSecureUsage("product-gallery", "image"), "gallery");
  assert.equal(normalizeSecureUsage("product-icon", "image"), "icon");
  assert.equal(normalizeSecureUsage("product-video", "video"), "video");
  assert.equal(normalizeSecureUsage("product-badge", "image"), "badge");
  assert.equal(normalizeSecureUsage("product-document", "image"), "document");
});

test("secure upload payload preserves the authorized product owner", () => {
  const parsed = parseSecureClientUploadPayload(JSON.stringify({
    sessionId: SESSION_ID,
    expectedBytes: 1_024,
    mimeType: "image/webp",
    originalName: "gallery.webp",
    kind: "image",
    metadata: { usage: "gallery", entityType: "product", entityId: "product-slug" },
  }));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.metadata.entityType, "product");
  assert.equal(parsed.data.metadata.entityId, "product-slug");
});
