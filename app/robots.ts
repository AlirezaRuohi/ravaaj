import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/ravaj-ops/",
        "/api/",
        "/auth/",
        "/auth2/",
        "/dashboard/",
        "/me/",
        "/creator/",
        "/complete-profile/",
        "/payment/",
        "/search",
        "/copy-code",
        "/test-500",
        "/offline",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
