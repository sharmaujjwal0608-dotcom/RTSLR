import type { MetadataRoute } from "next";
import { PUBLIC_ROUTES, absoluteUrl, siteUrl } from "@/components/layout/siteUrl";
import { SIGNS } from "@/features/learning/content";

/** Without NEXT_PUBLIC_SITE_URL the sitemap is empty: no address is invented. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  if (!base) return [];
  const paths = [...PUBLIC_ROUTES, ...SIGNS.map((sign) => `/learn/sign/${sign.id}`)];
  return paths.map((path) => ({ url: absoluteUrl(base, path) }));
}
