import type { NextConfig } from "next";
import { unusedImagePlatformFiles } from "./lib/media/native-image-platform";

const production = process.env.NODE_ENV === "production";
const report = process.report?.getReport() as { header?: { glibcVersionRuntime?: string } } | undefined;
const unusedImageFiles = unusedImagePlatformFiles({
  vercel: process.env.VERCEL === "1", platform: process.platform, arch: process.arch,
  glibc: report?.header?.glibcVersionRuntime,
});

// This app generates the native Prisma library engine (see schema.prisma).
// The other database/edge WASM engines are not runtime dependencies of it.
const nativePrismaTraceExcludes = [
  "node_modules/@prisma/client/runtime/query_*_bg.*.wasm-base64.*",
  "node_modules/@prisma/client/runtime/*.map",
];

// Content-Security-Policy is generated per request in proxy.ts so every page
// receives a fresh script nonce. Static security headers remain here.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-site" },
  ...(production
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  outputFileTracingExcludes: { "/*": [...nativePrismaTraceExcludes, ...unusedImageFiles] },
  // Playwright exercises the real dashboard controls in Next dev. The built-in
  // dev indicator is a framework overlay that can cover the bottom navigation
  // on 320/390px viewports, so disable it only for the explicit E2E fixture.
  ...(process.env.DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED === "true"
    ? { devIndicators: false as const }
    : {}),
  // Weekly share cards are rendered client-side; no Chromium runtime bundle is needed.
  experimental: {
    cssChunking: {
      type: "graph",
      requestCost: 20000,
      weightDistribution: 0.1,
    },
  },
  poweredByHeader: false,
  images: {
    qualities: [72, 75, 85],
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "public.blob.vercel-storage.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/auth2", destination: "/auth", permanent: true },
      { source: "/rawag-plus-preview", destination: "/pricing", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
