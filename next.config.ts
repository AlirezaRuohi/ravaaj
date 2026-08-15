import type { NextConfig } from "next";

const production = process.env.NODE_ENV === "production";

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
  // @sparticuz/chromium resolves its compressed binaries with relative paths.
  // Keeping it external prevents Turbopack/Webpack from rewriting those paths.
  serverExternalPackages: ["@sparticuz/chromium"],
  // Vercel deploys only files found by Next.js output tracing. The Chromium
  // Brotli archives are runtime assets rather than regular imports, so include
  // them explicitly in the weekly-card function bundle.
  outputFileTracingIncludes: {
    "/api/weekly-card-image": [
      "./node_modules/@sparticuz/chromium/bin/**/*",
      "./node_modules/@sparticuz/chromium/build/**/*",
      "./node_modules/@sparticuz/chromium/package.json",
      "./node_modules/playwright-core/**/*",
    ],
  },
  poweredByHeader: false,
  images: {
    qualities: [72, 75],
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "public.blob.vercel-storage.com" },
    ],
  },
  async redirects() {
    return [{ source: "/auth2", destination: "/auth", permanent: true }];
  },
  async headers() {
    const verificationHeaders = [
      { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
    ];

    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/74277773.txt", headers: verificationHeaders },
      { source: "/", headers: verificationHeaders },
    ];
  },
};

export default nextConfig;
