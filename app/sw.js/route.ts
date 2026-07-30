export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const source = `
const VERSION = "rawag-public-v5";
const STATIC_CACHE = VERSION + "-static";
const OFFLINE_URL = "/offline";
const CORE_ASSETS = [
  OFFLINE_URL,
  "/icons/ravaj.svg",
  "/font/Vazir.woff2",
  "/font/Vazir-Bold.woff2"
];

const PRIVATE_PREFIXES = [
  "/api",
  "/admin",
  "/auth",
  "/auth2",
  "/complete-profile",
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
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("rawag-public-") && key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const acceptsHtml = request.headers.get("accept")?.includes("text/html") ?? false;

  if (request.mode === "navigate" && acceptsHtml) {
    if (isPrivatePath(url.pathname)) return;

    event.respondWith(
      fetch(request).catch(async () => {
        const cachedOffline = await caches.match(OFFLINE_URL);
        if (cachedOffline) return cachedOffline;

        return new Response(
          "<!doctype html><html lang='fa' dir='rtl'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>اتصال اینترنت برقرار نیست | رواج</title><body style='font-family:Tahoma,Arial,sans-serif;text-align:center;padding:48px 20px;background:#faf8ff;color:#24163d'><h1>اتصال اینترنت برقرار نیست</h1><p>اتصال دستگاهت را بررسی کن و دوباره تلاش کن.</p><button onclick='location.reload()' style='border:0;border-radius:14px;background:#6d28d9;color:white;padding:12px 20px;font:inherit'>بررسی دوباره</button></body></html>",
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        );
      })
    );
    return;
  }

  if (isPrivatePath(url.pathname) || !isStaticAsset(url)) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok && (response.type === "basic" || response.type === "default")) {
            const copy = response.clone();
            void caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || network;
    })
  );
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
