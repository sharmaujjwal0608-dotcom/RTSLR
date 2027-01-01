import { layoutMessages } from "./navigation";

/**
 * The browser tab title of every page in Hindi. The server always sends the
 * English title (the `metadata` of each page), which is what search engines
 * read; `LocalisedTitle` puts the Hindi one in its place while the interface
 * is in Hindi. A new page needs a line here: pageTitles.test.ts compares this
 * list with the page files.
 */
const nav = layoutMessages.hi.nav;
const LEARN = nav.learn;
const SITE = "RTSLR";
const withSite = (title: string) => `${title} — ${SITE}`;

/** Under /learn/sign/ the title is the sign's own Hindi word. */
export const SIGN_ROUTE = "/learn/sign/[id]";
const SIGN_PREFIX = "/learn/sign/";

export const HINDI_TITLES: Readonly<Record<string, string>> = {
  "/": `${SITE} — कैमरे के सामने संकेत करें, उसे टेक्स्ट में पढ़ें`,
  "/about": withSite(nav.about),
  "/call": withSite(nav.call),
  "/credits": withSite(nav.credits),
  "/design-system": withSite("डिज़ाइन सिस्टम"),
  "/learn": withSite(LEARN),
  "/learn/alphabet": withSite(`अक्षर और संख्याएँ — ${LEARN}`),
  "/learn/everyday": withSite(`रोज़मर्रा के शब्द — ${LEARN}`),
  "/learn/practice": withSite(`अभ्यास — ${LEARN}`),
  "/learn/progress": withSite(`प्रगति — ${LEARN}`),
  [SIGN_ROUTE]: withSite(`{sign} — ${LEARN}`),
  "/my-space": withSite(nav.mySpace),
  "/product": withSite(nav.product),
  "/research": withSite("शोध नोट्स"),
  "/studio": withSite(nav.studio),
  "/use-cases": withSite(nav.useCases),
};
export const HINDI_SIGN_NOT_FOUND = withSite(`संकेत नहीं मिला — ${LEARN}`);
export const HINDI_NOT_FOUND = withSite("पेज नहीं मिला");

const clean = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);

/** The sign id when the address is a sign page, otherwise null. */
export function signIdOf(pathname: string): string | null {
  const path = clean(pathname);
  if (!path.startsWith(SIGN_PREFIX)) return null;
  const id = path.slice(SIGN_PREFIX.length);
  if (!id || id.includes("/")) return null;
  try {
    return decodeURIComponent(id);
  } catch {
    return null;
  }
}

/**
 * The Hindi title for an address. `signHi` is the Hindi word of the sign on a
 * sign page: undefined while it is not known yet (the answer is then null and
 * the title is left alone), null when there is no such sign.
 */
export function hindiTitle(pathname: string, signHi?: string | null): string | null {
  const path = clean(pathname);
  if (signIdOf(path) !== null) {
    if (signHi === undefined) return null;
    return signHi === null ? HINDI_SIGN_NOT_FOUND : HINDI_TITLES[SIGN_ROUTE].replace("{sign}", signHi);
  }
  // An address that is no page shows the "page not found" page.
  return HINDI_TITLES[path] ?? HINDI_NOT_FOUND;
}
