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
  // Playwright exercises the real dashboard controls in Next dev. The built-in
  // dev indicator is a framework overlay that can cover the bottom navigation
  // on 320/390px viewports, so disable it only for the explicit E2E fixture.
  ...(process.env.DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED === "true"
    ? { devIndicators: false as const }
    : {}),
  // Weekly share cards are rendered client-side; no Chromium runtime bundle is needed.
  poweredByHeader: false,
  images: {
    qualities: [72, 75],
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "public.blob.vercel-storage.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/auth2", destination: "/auth", permanent: true },
      { source: "/rawag-plus-preview", destination: "/pricing", permanent: true },
      { source: "/plus-v2-preview", destination: "/pricing", permanent: true },
      { source: "/admin/plus-v2/addons", destination: "/admin/plus-v2/pricing", permanent: false },
      { source: "/me/revenue/plus-v2", destination: "/me/plus/usage", permanent: false },
      { source: "/me/revenue/plus-v2/subscriptions", destination: "/me/plus/subscriptions", permanent: false },
      { source: "/me/revenue/plus-v2/growth", destination: "/me/plus/growth", permanent: false },
      { source: "/me/revenue/plus-v2/discover", destination: "/me/plus/discover", permanent: false },
      { source: "/me/revenue/plus-v2/addons", destination: "/me/plus/addons", permanent: false },
      { source: "/me/revenue/plus-v2/payment", destination: "/me/plus/payment", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
