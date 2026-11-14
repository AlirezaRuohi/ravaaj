import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

function loadWorker(fetchImplementation) {
  const routeSource = read("app/sw.js/route.ts");
  const tick = String.fromCharCode(96);
  const prefix = "const source = " + tick;
  const first = routeSource.indexOf(prefix);
  const last = routeSource.lastIndexOf(tick + ";\n\nexport async function GET");
  assert.ok(first >= 0 && last > first, "inline worker source should be available");
  const workerSource = routeSource.slice(first + prefix.length, last);

  const listeners = new Map();
  const messages = [];
  const stored = [];
  const cache = {
    match: async (path) => path === "/offline" ? new Response("OFFLINE", { status: 200, headers: { "content-type": "text/html" } }) : undefined,
    put: async (request) => { stored.push(request); },
    add: async () => {},
  };
  const worker = {
    location: { origin: "https://ravaaj.ir" },
    addEventListener: (name, callback) => listeners.set(name, callback),
    clients: { get: async () => ({ postMessage: (message) => messages.push(message) }), claim: async () => {} },
    registration: { navigationPreload: { enable: async () => {} } },
    skipWaiting: async () => {},
  };

  runInNewContext(workerSource, {
    self: worker,
    caches: { open: async () => cache, keys: async () => [] },
    fetch: fetchImplementation,
    Response, Request, URL, TypeError, Error,
    setTimeout, clearTimeout,
  });

  return {
    messages, stored,
    async request(path, { mode = "navigate", headers = { accept: "text/html" }, preloadResponse } = {}) {
      const request = {
        url: "https://ravaaj.ir" + path,
        mode, method: "GET",
        headers: {
          get: (name) => {
            const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase());
            return entry ? entry[1] : null;
          },
        },
        signal: { aborted: false },
      };
      let result;
      listeners.get("fetch")({
        request,
        clientId: "tab",
        preloadResponse: preloadResponse ?? Promise.resolve(undefined),
        respondWith: (response) => { result = response; },
        waitUntil: () => {},
      });
      return result ? await result : undefined;
    },
  };
}

test("offline navigation to public and private pages uses safe fallback, not 404", async () => {
  const worker = loadWorker(async () => { throw new TypeError("Failed to fetch"); });
  for (const path of ["/", "/products", "/me", "/me?view=campaigns", "/admin", "/payment/card-to-card/example"]) {
    const response = await worker.request(path);
    assert.equal(await response.text(), "OFFLINE", path);
    assert.equal(response.status, 200);
  }
  assert.equal(worker.stored.length, 0, "dashboard, admin, and payment HTML must never be cached");
});

test("a real HTTP 404 remains a real 404 while the network is reachable", async () => {
  const worker = loadWorker(async () => new Response("real missing page", { status: 404 }));
  const response = await worker.request("/not-a-real-page");
  assert.equal(response.status, 404);
  assert.equal(await response.text(), "real missing page");
});

test("RSC failures notify the browser without serving offline HTML or caching private data", async () => {
  const worker = loadWorker(async () => { throw new TypeError("network down"); });
  const response = await worker.request("/me?_rsc=offline", { mode: "cors", headers: { RSC: "1" } });
  assert.equal(response.type, "error");
  assert.equal(worker.messages.length, 1);
  assert.equal(worker.messages[0].type, "RAWAG_NAVIGATION_NETWORK_FAILURE");
  assert.equal(worker.stored.length, 0);
});

test("API navigation is never rewritten to offline HTML", async () => {
  const worker = loadWorker(async () => { throw new TypeError("offline"); });
  const response = await worker.request("/api/me/wallet");
  assert.equal(response, undefined);
});

test("sitewide connectivity notification reacts only to real browser and navigation events", () => {
  const monitor = read("components/connectivity/ConnectivityMonitor.tsx");
  const registrar = read("components/PwaRegistrar.tsx");
  const layout = read("app/layout.tsx");
  const serviceWorker = read("app/sw.js/route.ts");
  assert.match(layout, /<ConnectivityMonitor \/>/);
  assert.match(monitor, /window\.addEventListener\("offline", onOffline\)/);
  assert.match(monitor, /window\.addEventListener\("online", onOnline\)/);
  assert.match(monitor, /navigator\.serviceWorker\?\.addEventListener\("message", onServiceWorkerMessage\)/);
  assert.match(monitor, /RAWAG_NAVIGATION_NETWORK_FAILURE/);
  assert.match(monitor, /prefetch === true/);
  assert.match(monitor, /window\.location\.reload\(\)/);
  assert.match(monitor, /دستگاه آفلاین است/);
  assert.match(monitor, /بارگذاری صفحه انجام نشد/);
  assert.match(monitor, /role="status"/);
  assert.doesNotMatch(monitor, /fetch\(|setInterval|\/api\/health|HEALTH_PATH|CONSECUTIVE_FAILURES_FOR_UNREACHABLE/);
  assert.doesNotMatch(monitor, /role="alertdialog"|aria-modal="true"/);
  assert.match(registrar, /void register\(\);/);
  assert.doesNotMatch(registrar, /window\.addEventListener\("load", register/);
  assert.match(serviceWorker, /const NAVIGATION_TIMEOUT_MS = 12000/);
  assert.match(serviceWorker, /const VERSION = "rawag-public-v10"/);
});
