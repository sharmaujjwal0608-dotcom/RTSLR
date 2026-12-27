import type { MetadataRoute } from "next";
import { absoluteUrl, siteUrl } from "@/components/layout/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/design-system"] },
    // Named only when the address of the site is known.
    ...(base ? { sitemap: absoluteUrl(base, "/sitemap.xml") } : {}),
  };
}
