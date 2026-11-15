export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const source = `
const VERSION = "rawag-public-v10";
const NAVIGATION_TIMEOUT_MS = 12000;
const STATIC_CACHE = VERSION + "-static";
const OFFLINE_URL = "/offline";
const CORE_ASSETS = [
  OFFLINE_URL,
  "/images/brand/pwa-512.png",
  "/font/Vazir.woff2",
  "/font/Vazir-Bold.woff2"
];

const PRIVATE_PREFIXES = [
  "/api",
  "/admin",
  "/auth",
  "/auth2",
  "/complete-profile",
  "/creator",
  "/me",
  "/payment",
  "/payments",
  "/checkout",
  "/wallet"
];

const isPrivatePath = (pathname) =>
  PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));

const isStaticAsset = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/font/") ||
  url.pathname.startsWith("/icons/") ||
  /\\.(?:css|js|woff2?|png|jpe?g|webp|avif|svg|ico)$/i.test(url.pathname);

const fallbackDocument = () => new Response(
  "<!doctype html><html lang='fa' dir='rtl'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover'><title>دسترسی به رواج برقرار نشد</title><body style='margin:0;overflow:hidden;font-family:Tahoma,Arial,sans-serif;background:#f8f5ff;color:#24163d'><main style='position:fixed;inset:0;box-sizing:border-box;display:grid;place-items:center;overflow:hidden;padding:18px;background:radial-gradient(circle at 20% 15%,rgba(139,92,246,.18),transparent 34%),linear-gradient(145deg,#fbfaff,#f4efff)'><section style='box-sizing:border-box;width:min(440px,100%);border:1px solid #e9ddff;border-radius:28px;background:white;padding:28px;text-align:center;box-shadow:0 24px 70px rgba(76,29,149,.12)'><img src='/images/brand/pwa-512.png' alt='رواج' width='82' height='82' style='display:block;margin:0 auto'><h1 style='margin:16px 0 0;font-size:24px'>فعلاً به رواج دسترسی نداریم</h1><p style='margin:10px 0 0;line-height:1.9;color:#6b617c'>ممکن است اتصال اینترنت ناپایدار باشد یا ارتباط با رواج موقتاً پاسخ ندهد.</p><button onclick='location.reload()' style='width:100%;margin-top:20px;border:0;border-radius:16px;background:#6d28d9;color:white;padding:12px 18px;font:inherit;font-weight:700'>بررسی دوباره</button></section></main></body></html>",
  {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Rawag-Offline-Fallback": "1"
    }
  }
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => Promise.allSettled(
        CORE_ASSETS.map((asset) => cache.add(new Request(asset, { cache: "reload" })))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if (self.registration.navigationPreload) {
      await self.registration.navigationPreload.enable();
    }

    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith("rawag-public-") && key !== STATIC_CACHE)
        .map((key) => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

async function withNetworkDeadline(operation, timeoutMs) {
  let timeoutId;
  try {
    return await Promise.race([
      operation,
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("RAWAG_NAVIGATION_TIMEOUT")), timeoutMs);
      })
    ]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

async function cachedOfflineDocument() {
  try {
    const cache = await caches.open(STATIC_CACHE);
    const cachedOffline = await cache.match(OFFLINE_URL, { ignoreSearch: true });
    if (cachedOffline) return cachedOffline;
  } catch {
    // Cache storage may be unavailable; do not cache or expose private responses.
  }
  return fallbackDocument();
}

async function handleNavigation(event) {
  const request = event.request;
  try {
    return await withNetworkDeadline((async () => {
      const preloadResponse = await event.preloadResponse;
      return preloadResponse || fetch(request);
    })(), NAVIGATION_TIMEOUT_MS);
  } catch (error) {
    const aborted = request.signal?.aborted;
    const timedOut = error?.message === "RAWAG_NAVIGATION_TIMEOUT";
    const networkFailure = error instanceof TypeError || error?.name === "TypeError" || error?.name === "AbortError";
    if (aborted || (!timedOut && !networkFailure)) return Response.error();
    return cachedOfflineDocument();
  }
}

async function handleRscRequest(event) {
  const request = event.request;
  try {
    return await withNetworkDeadline(fetch(request), NAVIGATION_TIMEOUT_MS);
  } catch (error) {
    const timedOut = error?.message === "RAWAG_NAVIGATION_TIMEOUT";
    const networkFailure = error instanceof TypeError || error?.name === "TypeError" || error?.name === "AbortError";
    if (!request.signal?.aborted && (timedOut || networkFailure)) {
      try {
        const client = event.clientId ? await self.clients.get(event.clientId) : null;
        client?.postMessage({
          type: "RAWAG_NAVIGATION_NETWORK_FAILURE",
          prefetch: request.headers.get("next-router-prefetch") === "1"
        });
      } catch {
        // The original client may have navigated away.
      }
    }
    return Response.error();
  }
}

const safeNotificationPath = (value, fallback = "/") => {
  try {
    const url = new URL(typeof value === "string" ? value : fallback, self.location.origin);
    if (url.origin !== self.location.origin) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
};

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = {};
    try {
      payload = event.data ? event.data.json() : {};
    } catch {
      payload = { title: "اعلان جدید رواج", body: "برای دیدن جزئیات وارد رواج شو." };
    }
    const title = typeof payload.title === "string" && payload.title.trim()
      ? payload.title.slice(0, 120)
      : "اعلان جدید رواج";
    const body = typeof payload.body === "string" ? payload.body.slice(0, 300) : "";
    const url = safeNotificationPath(payload.url, "/");
    await self.registration.showNotification(title, {
      body,
      icon: typeof payload.icon === "string" ? safeNotificationPath(payload.icon, "/images/brand/pwa-512.png") : "/images/brand/pwa-512.png",
      badge: typeof payload.badge === "string" ? safeNotificationPath(payload.badge, "/icons/ravaj-pwa.svg") : "/icons/ravaj-pwa.svg",
      tag: typeof payload.tag === "string" ? payload.tag.slice(0, 180) : undefined,
      dir: "rtl",
      lang: "fa",
      renotify: false,
      data: {
        ...(payload.data && typeof payload.data === "object" ? payload.data : {}),
        url,
      },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const path = safeNotificationPath(event.notification.data?.url, "/");
    const target = new URL(path, self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      try {
        if (new URL(client.url).origin !== self.location.origin) continue;
        if ("navigate" in client) await client.navigate(target);
        await client.focus();
        return;
      } catch {
        // Try the next controlled window.
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const acceptsHtml = request.headers.get("accept")?.includes("text/html") ?? false;

  if (request.mode === "navigate" && acceptsHtml && !url.pathname.startsWith("/api/")) {
    event.respondWith(handleNavigation(event));
    return;
  }

  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  const isRscRequest = request.headers.get("RSC") === "1"
    || request.headers.get("next-router-state-tree") !== null
    || url.searchParams.has("_rsc");
  if (isRscRequest) {
    event.respondWith(handleRscRequest(event));
    return;
  }

  if (isPrivatePath(url.pathname) || !isStaticAsset(url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request);

    if (cached) {
      event.waitUntil(
        fetch(request)
          .then((response) => {
            if (response.ok && (response.type === "basic" || response.type === "default")) {
              return cache.put(request, response.clone());
            }
          })
          .catch(() => undefined)
      );
      return cached;
    }

    try {
      const response = await fetch(request);
      if (response.ok && (response.type === "basic" || response.type === "default")) {
        event.waitUntil(cache.put(request, response.clone()));
      }
      return response;
    } catch {
      return Response.error();
    }
  })());
});
`;

export async function GET() {
  return new Response(source, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
