import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import {
  createVapidAuthorization,
  encryptWebPushPayload,
  isAllowedPushEndpointHost,
  parseWebPushConfig,
  validateWebPushSubscriptionData,
} from "@/lib/notifications/web-push";

function hkdfExtract(salt: Buffer, ikm: Buffer) {
  return crypto.createHmac("sha256", salt).update(ikm).digest();
}
function hkdfExpand(prk: Buffer, info: Buffer, length: number) {
  const blocks: Buffer[] = [];
  let previous = Buffer.alloc(0);
  for (let index = 1; Buffer.concat(blocks).length < length; index += 1) {
    previous = crypto.createHmac("sha256", prk)
      .update(Buffer.concat([previous, info, Buffer.from([index])]))
      .digest();
    blocks.push(previous);
  }
  return Buffer.concat(blocks).subarray(0, length);
}

test("aes128gcm Web Push payload round-trips with the browser key material", () => {
  const client = crypto.createECDH("prime256v1");
  client.generateKeys();
  const clientPublic = client.getPublicKey();
  const auth = crypto.randomBytes(16);
  const payload = JSON.stringify({ title: "سلام رواج", url: "/me?view=notifications" });
  const encrypted = encryptWebPushPayload({
    clientPublicKey: clientPublic.toString("base64url"),
    authSecret: auth.toString("base64url"),
    payload,
  });

  const body = encrypted.body;
  const salt = body.subarray(0, 16);
  const recordSize = body.readUInt32BE(16);
  const keyLength = body[20];
  const serverPublic = body.subarray(21, 21 + keyLength);
  const ciphertext = body.subarray(21 + keyLength);
  assert.equal(recordSize, 4096);
  assert.equal(keyLength, 65);

  const shared = client.computeSecret(serverPublic);
  const authPrk = hkdfExtract(auth, shared);
  const ikm = hkdfExpand(authPrk, Buffer.concat([Buffer.from("WebPush: info\0", "ascii"), clientPublic, serverPublic]), 32);
  const prk = hkdfExtract(salt, ikm);
  const cek = hkdfExpand(prk, Buffer.from("Content-Encoding: aes128gcm\0", "ascii"), 16);
  const nonce = hkdfExpand(prk, Buffer.from("Content-Encoding: nonce\0", "ascii"), 12);
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const encryptedRecord = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(encryptedRecord), decipher.final()]);
  assert.equal(plaintext[plaintext.length - 1], 2);
  assert.equal(plaintext.subarray(0, -1).toString("utf8"), payload);
});

test("VAPID token is ES256 and validates against the configured public key", () => {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const publicBytes = ecdh.getPublicKey();
  const rawPrivateKey = ecdh.getPrivateKey();
  const privateKey = Buffer.alloc(32);
  rawPrivateKey.copy(privateKey, 32 - rawPrivateKey.length);
  const config = parseWebPushConfig({
    publicKey: publicBytes.toString("base64url"),
    privateKey: privateKey.toString("base64url"),
    subject: "https://www.ravaaj.ir",
  });
  assert.ok(config);
  const authorization = createVapidAuthorization("https://push.example.test/send/abc", config!, 2_000_000_000);
  const match = authorization.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.ok(match);
  assert.equal(match![2], config!.publicKey);
  const [header, payload, signature] = match![1].split(".");
  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  assert.equal(parsed.aud, "https://push.example.test");
  assert.equal(parsed.sub, "https://www.ravaaj.ir");
  assert.equal(parsed.exp, 2_000_043_200);

  const publicKey = crypto.createPublicKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: publicBytes.subarray(1, 33).toString("base64url"),
      y: publicBytes.subarray(33, 65).toString("base64url"),
    },
    format: "jwk",
  });
  assert.equal(crypto.verify(
    "sha256",
    Buffer.from(`${header}.${payload}`),
    { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"),
  ), true);
});


test("Push endpoints are restricted to browser push-service hosts", () => {
  assert.equal(isAllowedPushEndpointHost("fcm.googleapis.com"), true);
  assert.equal(isAllowedPushEndpointHost("updates.push.services.mozilla.com"), true);
  assert.equal(isAllowedPushEndpointHost("web.push.apple.com"), true);
  assert.equal(isAllowedPushEndpointHost("db5.notify.windows.com"), true);
  assert.equal(isAllowedPushEndpointHost("example.com"), false);

  const client = crypto.createECDH("prime256v1");
  client.generateKeys();
  assert.throws(() => validateWebPushSubscriptionData({
    endpoint: "https://example.com/arbitrary-callback",
    p256dh: client.getPublicKey().toString("base64url"),
    auth: crypto.randomBytes(16).toString("base64url"),
  }), /provider is not allowed/);
});


test("legacy VAPID mailto contacts are normalized to the canonical Ravaaj domain", () => {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const publicBytes = ecdh.getPublicKey();
  const rawPrivateKey = ecdh.getPrivateKey();
  const privateKey = Buffer.alloc(32);
  rawPrivateKey.copy(privateKey, 32 - rawPrivateKey.length);
  const config = parseWebPushConfig({
    publicKey: publicBytes.toString("base64url"),
    privateKey: privateKey.toString("base64url"),
    subject: "mailto:security@rawag.ir",
  });
  assert.ok(config);
  assert.equal(config.subject, "mailto:security@ravaaj.ir");
});
