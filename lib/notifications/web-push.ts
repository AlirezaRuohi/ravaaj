import crypto from "node:crypto";
import { normalizeRavaajMailtoSubject } from "@/lib/communications/email-domain";

const MAX_PUSH_PAYLOAD_BYTES = 3000;
const DEFAULT_RECORD_SIZE = 4096;
const MAX_TTL_SECONDS = 28 * 24 * 60 * 60;
const DEFAULT_PUSH_ENDPOINT_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
] as const;

export type WebPushConfig = {
  publicKey: string;
  privateKey: string;
  subject: string;
  publicKeyBytes: Buffer;
  privateKeyBytes: Buffer;
  privateKeyObject: crypto.KeyObject;
};

export type WebPushSubscriptionData = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

export class WebPushConfigurationError extends Error {
  code = "WEB_PUSH_CONFIGURATION_ERROR" as const;
}

export class PushSubscriptionDataError extends Error {
  code = "PUSH_SUBSCRIPTION_DATA_ERROR" as const;
}

function base64Url(value: Buffer | Uint8Array) {
  return Buffer.from(value).toString("base64url");
}

function decodeBase64Url(value: string, label: string) {
  if (!value || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new PushSubscriptionDataError(`${label} معتبر نیست.`);
  }
  try {
    return Buffer.from(value, "base64url");
  } catch {
    throw new PushSubscriptionDataError(`${label} معتبر نیست.`);
  }
}

function normalizeVapidSubject(value: string) {
  const subject = value.trim();
  if (subject.startsWith("mailto:") && subject.length > 7) return normalizeRavaajMailtoSubject(subject);
  try {
    const url = new URL(subject);
    if (url.protocol === "https:") return url.origin;
  } catch {
    // fall through
  }
  throw new WebPushConfigurationError("WEB_PUSH_VAPID_SUBJECT must be a mailto: or https: URI.");
}

export function parseWebPushConfig(input: {
  publicKey?: string | null;
  privateKey?: string | null;
  subject?: string | null;
}): WebPushConfig | null {
  const publicKey = input.publicKey?.trim() ?? "";
  const privateKey = input.privateKey?.trim() ?? "";
  const subjectRaw = input.subject?.trim() ?? "";
  if (!publicKey || !privateKey || !subjectRaw) return null;

  try {
    const publicKeyBytes = Buffer.from(publicKey, "base64url");
    const privateKeyBytes = Buffer.from(privateKey, "base64url");
    if (publicKeyBytes.length !== 65 || publicKeyBytes[0] !== 4 || privateKeyBytes.length !== 32) {
      return null;
    }
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.setPrivateKey(privateKeyBytes);
    const derivedPublic = ecdh.getPublicKey();
    if (derivedPublic.length !== publicKeyBytes.length || !crypto.timingSafeEqual(derivedPublic, publicKeyBytes)) {
      return null;
    }
    const privateKeyObject = crypto.createPrivateKey({
      key: {
        kty: "EC",
        crv: "P-256",
        x: base64Url(publicKeyBytes.subarray(1, 33)),
        y: base64Url(publicKeyBytes.subarray(33, 65)),
        d: base64Url(privateKeyBytes),
      },
      format: "jwk",
    });
    return {
      publicKey,
      privateKey,
      subject: normalizeVapidSubject(subjectRaw),
      publicKeyBytes,
      privateKeyBytes,
      privateKeyObject,
    };
  } catch {
    return null;
  }
}

export function webPushConfig() {
  return parseWebPushConfig({
    publicKey: process.env.WEB_PUSH_VAPID_PUBLIC_KEY,
    privateKey: process.env.WEB_PUSH_VAPID_PRIVATE_KEY,
    subject: process.env.WEB_PUSH_VAPID_SUBJECT,
  });
}

export function requireWebPushConfig() {
  const config = webPushConfig();
  if (!config) {
    throw new WebPushConfigurationError("Web Push VAPID configuration is missing or invalid.");
  }
  return config;
}

export function webPushPublicKey() {
  return webPushConfig()?.publicKey ?? null;
}

export function webPushConfigured() {
  return Boolean(webPushConfig());
}

function storageKey(config: WebPushConfig) {
  return crypto
    .createHash("sha256")
    .update("rawag:web-push:storage:v1\0", "utf8")
    .update(config.privateKeyBytes)
    .digest();
}

export function encryptStoredPushField(value: string, config = requireWebPushConfig()) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", storageKey(config), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", base64Url(iv), base64Url(ciphertext), base64Url(tag)].join(".");
}

export function decryptStoredPushField(value: string, config = requireWebPushConfig()) {
  const parts = value.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new PushSubscriptionDataError("Stored push subscription has an unsupported format.");
  }
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const ciphertext = Buffer.from(parts[2], "base64url");
    const tag = Buffer.from(parts[3], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", storageKey(config), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    throw new PushSubscriptionDataError("Stored push subscription cannot be decrypted.");
  }
}

export function webPushEndpointHash(endpoint: string) {
  return crypto.createHash("sha256").update(endpoint, "utf8").digest("hex");
}

function configuredPushEndpointHosts() {
  return (process.env.WEB_PUSH_ENDPOINT_HOST_ALLOWLIST ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedPushEndpointHost(hostname: string) {
  const host = hostname.toLowerCase();
  const allowed = [...DEFAULT_PUSH_ENDPOINT_HOSTS, ...configuredPushEndpointHosts()];
  return allowed.some((candidate) => host === candidate || host.endsWith(`.${candidate}`));
}

export function validateWebPushSubscriptionData(value: WebPushSubscriptionData) {
  let endpoint: URL;
  try {
    endpoint = new URL(value.endpoint);
  } catch {
    throw new PushSubscriptionDataError("Push endpoint is invalid.");
  }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || value.endpoint.length > 4096) {
    throw new PushSubscriptionDataError("Push endpoint must be a public HTTPS URL.");
  }
  if (!isAllowedPushEndpointHost(endpoint.hostname)) {
    throw new PushSubscriptionDataError("Push endpoint provider is not allowed.");
  }
  const p256dh = decodeBase64Url(value.p256dh, "p256dh");
  const auth = decodeBase64Url(value.auth, "auth");
  if (p256dh.length !== 65 || p256dh[0] !== 4) {
    throw new PushSubscriptionDataError("p256dh must be an uncompressed P-256 public key.");
  }
  if (auth.length !== 16) {
    throw new PushSubscriptionDataError("auth must be a 16-byte Push API secret.");
  }
  return { endpoint: endpoint.toString(), p256dh: value.p256dh, auth: value.auth, p256dhBytes: p256dh, authBytes: auth };
}

function hkdfExtract(salt: Buffer, ikm: Buffer) {
  return crypto.createHmac("sha256", salt).update(ikm).digest();
}

function hkdfExpand(prk: Buffer, info: Buffer, length: number) {
  const blocks: Buffer[] = [];
  let previous = Buffer.alloc(0);
  const count = Math.ceil(length / 32);
  for (let index = 1; index <= count; index += 1) {
    previous = crypto
      .createHmac("sha256", prk)
      .update(Buffer.concat([previous, info, Buffer.from([index])]))
      .digest();
    blocks.push(previous);
  }
  return Buffer.concat(blocks).subarray(0, length);
}

export function encryptWebPushPayload(input: {
  clientPublicKey: string;
  authSecret: string;
  payload: string | Buffer;
  recordSize?: number;
}) {
  const clientPublicKey = decodeBase64Url(input.clientPublicKey, "p256dh");
  const authSecret = decodeBase64Url(input.authSecret, "auth");
  if (clientPublicKey.length !== 65 || clientPublicKey[0] !== 4 || authSecret.length !== 16) {
    throw new PushSubscriptionDataError("Push subscription keys are invalid.");
  }

  const payload = Buffer.isBuffer(input.payload) ? input.payload : Buffer.from(input.payload, "utf8");
  if (payload.length > MAX_PUSH_PAYLOAD_BYTES) {
    throw new PushSubscriptionDataError("Push payload is too large.");
  }

  const serverEcdh = crypto.createECDH("prime256v1");
  serverEcdh.generateKeys();
  const serverPublicKey = serverEcdh.getPublicKey();
  const sharedSecret = serverEcdh.computeSecret(clientPublicKey);
  const authPrk = hkdfExtract(authSecret, sharedSecret);
  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "ascii"),
    clientPublicKey,
    serverPublicKey,
  ]);
  const ikm = hkdfExpand(authPrk, keyInfo, 32);
  const salt = crypto.randomBytes(16);
  const prk = hkdfExtract(salt, ikm);
  const cek = hkdfExpand(prk, Buffer.from("Content-Encoding: aes128gcm\0", "ascii"), 16);
  const nonce = hkdfExpand(prk, Buffer.from("Content-Encoding: nonce\0", "ascii"), 12);

  const plaintext = Buffer.concat([payload, Buffer.from([2])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
  const recordSize = Math.max(encrypted.length, input.recordSize ?? DEFAULT_RECORD_SIZE);
  if (recordSize > 0xffffffff) throw new PushSubscriptionDataError("Push record size is invalid.");

  const recordSizeBytes = Buffer.alloc(4);
  recordSizeBytes.writeUInt32BE(recordSize, 0);
  const body = Buffer.concat([
    salt,
    recordSizeBytes,
    Buffer.from([serverPublicKey.length]),
    serverPublicKey,
    encrypted,
  ]);
  return { body, salt, serverPublicKey, recordSize };
}

export function createVapidAuthorization(
  endpoint: string,
  config: WebPushConfig = requireWebPushConfig(),
  nowSeconds = Math.floor(Date.now() / 1000),
) {
  const audience = new URL(endpoint).origin;
  const header = base64Url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = base64Url(Buffer.from(JSON.stringify({
    aud: audience,
    exp: nowSeconds + 12 * 60 * 60,
    sub: config.subject,
  })));
  const unsigned = `${header}.${payload}`;
  const signature = crypto.sign("sha256", Buffer.from(unsigned), {
    key: config.privateKeyObject,
    dsaEncoding: "ieee-p1363",
  });
  return `vapid t=${unsigned}.${base64Url(signature)}, k=${config.publicKey}`;
}

export async function sendWebPushMessage(input: {
  subscription: WebPushSubscriptionData;
  payload: Record<string, unknown> | string;
  ttlSeconds: number;
  urgency?: "very-low" | "low" | "normal" | "high";
}) {
  const config = requireWebPushConfig();
  const subscription = validateWebPushSubscriptionData(input.subscription);
  const payload = typeof input.payload === "string" ? input.payload : JSON.stringify(input.payload);
  const encrypted = encryptWebPushPayload({
    clientPublicKey: subscription.p256dh,
    authSecret: subscription.auth,
    payload,
  });
  const ttl = Math.max(0, Math.min(MAX_TTL_SECONDS, Math.trunc(input.ttlSeconds)));
  const response = await fetch(subscription.endpoint, {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: createVapidAuthorization(subscription.endpoint, config),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttl),
      Urgency: input.urgency ?? "normal",
    },
    body: new Uint8Array(encrypted.body),
    signal: AbortSignal.timeout(10_000),
  });
  const responseText = (await response.text().catch(() => "")).slice(0, 500);
  return {
    ok: response.ok,
    status: response.status,
    responseText,
    retryAfter: response.headers.get("retry-after"),
    providerMessageId: response.headers.get("location") ?? response.headers.get("x-request-id"),
  };
}
