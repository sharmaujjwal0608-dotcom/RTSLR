/** Every public page. `/design-system` is a reference for the team and stays out. */
export const PUBLIC_ROUTES = [
  "/",
  "/studio",
  "/my-space",
  "/learn",
  "/learn/alphabet",
  "/learn/everyday",
  "/learn/practice",
  "/learn/progress",
  "/call",
  "/product",
  "/use-cases",
  "/research",
  "/about",
  "/credits",
];

/**
 * The public address of the site, from NEXT_PUBLIC_SITE_URL (see
 * .env.example). Null when it is not set or not a web address: nothing then
 * names a domain, because none is known.
 */
export function siteUrl(): URL | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

/** The full address of a page, e.g. `absoluteUrl(base, "/learn")`. */
export function absoluteUrl(base: URL, path: string): string {
  return `${base.href.replace(/\/$/, "")}${path === "/" ? "" : path}`;
}
