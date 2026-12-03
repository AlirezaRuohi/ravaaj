import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { afterEach, beforeEach, test } from "node:test";
import { listPendingManagedUploads, uploadManagedMedia } from "./client-upload";

const originalFetch = globalThis.fetch;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
const originalNodeEnv = process.env.NODE_ENV;
const sessionId = "123e4567-e89b-42d3-a456-426614174000";
const storageKey = "rawag-pending-media-uploads-v2";
let storage: Map<string, string>;
let requests: string[];
let statuses: string[];
let respond: (url: string, init?: RequestInit) => Promise<Response>;

beforeEach(() => {
  storage = new Map();
  requests = [];
  statuses = [];
  Reflect.set(process.env, "NODE_ENV", "production");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      dispatchEvent: () => true,
    },
  });
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: { href: "https://example.test/products/new" },
  });
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    if (url === "/api/upload/capabilities") {
      return Response.json({ uploads: true, images: true, videos: true });
    }
    requests.push(url);
    return respond(url, init);
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
  if (originalLocation) Object.defineProperty(globalThis, "location", originalLocation);
  else Reflect.deleteProperty(globalThis, "location");
  if (originalNodeEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
  else Reflect.set(process.env, "NODE_ENV", originalNodeEnv);
});

function pendingForm(kind: "image" | "video" = "image") {
  const file = new File([new Uint8Array([1, 2, 3])], `sample.${kind === "image" ? "png" : "mp4"}`, {
    type: kind === "image" ? "image/png" : "video/mp4",
    lastModified: 1234,
  });
  storage.set(storageKey, JSON.stringify([{
    sessionId,
    fingerprint: `${file.name}\u001f${file.size}\u001f${file.type}\u001f${file.lastModified}`,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    phase: "uploaded",
    updatedAt: new Date().toISOString(),
  }]));
  const form = new FormData();
  form.set("file", file);
  form.set("kind", kind);
  return form;
}

test("resumed status network failure returns a retryable response and retains the session", async () => {
  const form = pendingForm();
  respond = async () => { throw new TypeError("Failed to fetch"); };
  const response = await uploadManagedMedia(form);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).retryable, true);
  assert.equal(listPendingManagedUploads()[0]?.sessionId, sessionId);
});

test("resumed finalize network failure is caught and can be retried without another upload", async () => {
  const form = pendingForm();
  respond = async (url) => {
    if (url.includes("/status/")) return Response.json({ status: "uploaded" });
    assert.equal(url, "/api/upload/finalize");
    throw new TypeError("Connection interrupted");
  };
  const response = await uploadManagedMedia(form);
  assert.equal(response.status, 503);
  assert.equal(listPendingManagedUploads()[0]?.sessionId, sessionId);
});

test("queued videos finalize immediately and report completion without waiting for polling recovery", async () => {
  const form = pendingForm("video");
  respond = async (url, init) => {
    if (url.includes("/status/")) return Response.json({ status: "queued" });
    assert.equal(url, "/api/upload/finalize");
    assert.deepEqual(JSON.parse(String(init?.body)), { sessionId });
    return Response.json({ ok: true, url: "https://example.test/video.mp4" }, { status: 201 });
  };
  const response = await uploadManagedMedia(form, { onStatus: (phase) => statuses.push(phase) });
  assert.equal(response.status, 201);
  assert.equal(statuses.at(-1), "completed");
  assert.equal(requests.length, 2);
  assert.deepEqual(listPendingManagedUploads(), []);
});

test("temporary recovery failures keep the durable session and expose the server diagnostic", async () => {
  const form = pendingForm();
  respond = async () => Response.json({
    ok: false, status: "uploaded", terminal: false, retryable: true,
    code: "image_save_failed", message: "Storage temporarily unavailable",
  }, { status: 503 });
  const response = await uploadManagedMedia(form);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, "image_save_failed");
  assert.equal(listPendingManagedUploads()[0]?.sessionId, sessionId);
});

test("polling a retryable recovery error exits without deleting the pending upload", async () => {
  const form = pendingForm();
  let polls = 0;
  respond = async (url) => {
    if (url === "/api/upload/finalize") return Response.json({ ok: true }, { status: 202 });
    polls += 1;
    if (polls === 1) return Response.json({ status: "uploaded" });
    return Response.json({ ok: false, retryable: true, code: "finalize_failed" }, { status: 503 });
  };
  const response = await uploadManagedMedia(form);
  assert.equal(response.status, 503);
  assert.equal(polls, 2);
  assert.equal(listPendingManagedUploads()[0]?.sessionId, sessionId);
});

test("a discarded Blob SDK error is reported as a concurrent limit only when the account is at capacity", async (t) => {
  const form = pendingForm();
  storage.delete(storageKey);

  // In Node the Blob SDK uses Undici directly, not globalThis.fetch.
  // Serve a real local presign response and assert the SDK reached it.
  const presign: Array<{ method?: string; url?: string }> = [];
  const server = createServer((request, response) => {
    presign.push({ method: request.method, url: request.url });
    request.resume();
    response.writeHead(429, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ code: "open_upload_limit" }));
  });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: { href: `http://127.0.0.1:${address.port}/products/new` },
  });

  const open = { atCapacity: true, uploads: [{ sessionId, fileName: "earlier.png" }] };
  respond = async (url) => {
    assert.equal(url, "/api/upload/open");
    return Response.json(open);
  };
  const response = await uploadManagedMedia(form);
  assert.equal(response.status, 429);
  assert.deepEqual((await response.json()).openUploads, open);
  assert.deepEqual(listPendingManagedUploads(), []);
  assert.deepEqual(presign, [{ method: "POST", url: "/api/upload/client" }]);

  // The presign error alone is not proof that concurrent quota is exhausted.
  open.atCapacity = false;
  const retry = await uploadManagedMedia(form);
  assert.equal(retry.status, 503);
  assert.equal((await retry.json()).retryable, true);
  assert.equal(listPendingManagedUploads().length, 1);
});
