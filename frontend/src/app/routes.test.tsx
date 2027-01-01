import { act, cleanup, render } from "@testing-library/react";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Children, Fragment, Suspense, cloneElement, isValidElement, type ReactNode } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";

/**
 * Smoke test of every page (package P-06, task T09-02).
 *
 * Each route's page component is rendered once in jsdom between the real site
 * header and footer. The test then checks that
 *   - the page shows, with exactly one main heading (h1);
 *   - every link to a place inside the site, from the header, the footer or a
 *     page, points to a route, a sign or a file that exists;
 *   - every link to a place on the same page points to something on that page;
 *   - no page asks another site for anything while it opens.
 *
 * Not covered here, because jsdom cannot do it:
 *   - `app/layout.tsx` itself (it needs the Next compiler for its fonts); the
 *     header, the main area and the footer are put together below the same way;
 *   - how a page looks, and anything that needs a real camera, canvas or WebGL.
 *
 * A new, renamed or removed route must be added to ROUTES: the first test
 * compares the list with the page files on disk.
 */

const h = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => h.pathname,
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  useRouter: () => ({ push() {}, replace() {}, prefetch() {}, back() {}, forward() {}, refresh() {} }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { FOOTER_GROUPS, MORE_PAGES, NAV_ITEMS, STUDIO_HREF } from "@/components/layout/navigation";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

type PageProps = { params: Promise<Record<string, string>> };
type PageModule = {
  default: (props: PageProps) => ReactNode | Promise<ReactNode>;
  generateStaticParams?: () => Record<string, string>[];
};

/** The 16 routes of the site. `[id]` routes are visited once for the first and once for the last known id. */
const ROUTES: { route: string; load: () => Promise<unknown> }[] = [
  { route: "/", load: () => import("./page") },
  { route: "/about", load: () => import("./about/page") },
  { route: "/call", load: () => import("./call/page") },
  { route: "/credits", load: () => import("./credits/page") },
  { route: "/design-system", load: () => import("./design-system/page") },
  { route: "/learn", load: () => import("./learn/page") },
  { route: "/learn/alphabet", load: () => import("./learn/alphabet/page") },
  { route: "/learn/everyday", load: () => import("./learn/everyday/page") },
  { route: "/learn/practice", load: () => import("./learn/practice/page") },
  { route: "/learn/progress", load: () => import("./learn/progress/page") },
  { route: "/learn/sign/[id]", load: () => import("./learn/sign/[id]/page") },
  { route: "/my-space", load: () => import("./my-space/page") },
  { route: "/product", load: () => import("./product/page") },
  { route: "/research", load: () => import("./research/page") },
  { route: "/studio", load: () => import("./studio/page") },
  { route: "/use-cases", load: () => import("./use-cases/page") },
];

/**
 * Pages that cannot be rendered in jsdom because they need a server API.
 * Add `"/route": "the reason"` here instead of faking the page. None today.
 */
const EXCLUDED: Record<string, string> = {};

/**
 * Addresses the footer already links to whose page is built by a later
 * package. Each one must still be missing on disk: when its page file
 * arrives, the first test below fails until the line here is removed and the
 * route is added to ROUTES. None today.
 */
const PENDING: Record<string, string> = {};

const SITE = "http://localhost";
const appDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(appDir, "../../public");

/* ------------------------------------------------------------ rendering */

/**
 * Runs the parts of a page that only the server can run (async components),
 * the way the server would, so the rest renders in jsdom. Only plain wrappers
 * are opened; what an ordinary component draws is left to React.
 */
async function runServerParts(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(runServerParts));
  if (!isValidElement<{ children?: ReactNode }>(node)) return node;
  const { type, props } = node;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") {
    return runServerParts(await (type as (props: unknown) => Promise<ReactNode>)(props));
  }
  if ((type === Suspense || type === Fragment || typeof type === "string") && props.children !== undefined) {
    return cloneElement(node, undefined, ...Children.toArray(await runServerParts(props.children)));
  }
  return node;
}

async function pageTree(page: PageModule["default"], props: PageProps): Promise<ReactNode> {
  // A page file is a server component: it has no hooks, so it can be called like the server calls it.
  return runServerParts(await page(props));
}

type Visit = {
  route: string;
  url: string;
  headings: string[];
  hrefs: string[];
  ids: Set<string>;
  error: unknown;
};

async function visit(route: string, url: string, tree: () => Promise<ReactNode>): Promise<Visit> {
  const result: Visit = { route, url, headings: [], hrefs: [], ids: new Set(), error: null };
  h.pathname = url;
  try {
    const content = await tree();
    const view = render(
      <I18nProvider>
        <SiteHeader />
        <main id="main" tabIndex={-1}>
          {content}
        </main>
        <SiteFooter />
      </I18nProvider>,
    );
    // Lets effects and the first round of loading settle.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const root = view.container;
    result.headings = Array.from(root.querySelectorAll("h1")).map((heading) => heading.textContent?.trim() ?? "");
    result.hrefs = Array.from(root.querySelectorAll("a[href]")).map((link) => link.getAttribute("href") ?? "");
    result.ids = new Set(Array.from(root.querySelectorAll("[id]")).map((element) => element.id));
  } catch (error) {
    result.error = error;
  } finally {
    cleanup();
  }
  return result;
}

/* ------------------------------------------------------------ the visits */

const visits: Visit[] = [];
const systemVisits: Visit[] = [];
const knownParams = new Map<string, Record<string, string>[]>();
const requested: string[] = [];

const patternOf = (route: string) => new RegExp(`^${route.replace(/\[[^/]+\]/g, "([^/]+)")}$`);
const fillRoute = (route: string, params: Record<string, string>) =>
  route.replace(/\[([^/]+)\]/g, (_whole, name: string) => params[name]);

beforeAll(async () => {
  // jsdom has no media queries, no canvas drawing and no layout. Media queries and canvas answer "not
  // available"; the observer that reports what scrolled into view exists but never reports anything.
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({ media: query, matches: false, addEventListener() {}, removeEventListener() {} }),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
  // Nothing leaves the test: every request is recorded and answered "not found".
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    requested.push(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    return new Response(null, { status: 404 });
  });

  for (const { route, load } of ROUTES) {
    if (route in EXCLUDED) continue;
    const page = (await load()) as PageModule;
    const isDynamic = route.includes("[");
    const all: Record<string, string>[] = isDynamic ? (page.generateStaticParams?.() ?? []) : [{}];
    if (isDynamic) knownParams.set(route, all);
    const chosen = isDynamic ? [all[0], all[all.length - 1]].filter(Boolean) : all;
    for (const params of chosen) {
      visits.push(await visit(route, fillRoute(route, params), () => pageTree(page.default, { params: Promise.resolve(params) })));
    }
  }

  const { default: NotFound } = await import("./not-found");
  systemVisits.push(await visit("(page not found)", "/no-such-page", async () => <NotFound />));
  const { default: ErrorPage } = await import("./error");
  // The error page writes the error to the console, as it should. Kept out of the test output.
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  systemVisits.push(
    await visit("(page error)", "/", async () => <ErrorPage error={new Error("test")} retry={() => {}} />),
  );
  quiet.mockRestore();
}, 180_000);

afterAll(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "matchMedia");
});

/* ------------------------------------------------------------ link checking */

/** Says what is wrong with a link, or null when it leads somewhere that exists. */
function problemWith(href: string, from: Visit): string | null {
  if (/^(https?:|mailto:|tel:)/i.test(href)) return null; // another site: not checked here
  if (href.startsWith("#")) {
    const id = decodeURIComponent(href.slice(1));
    return id === "" || from.ids.has(id) ? null : `nothing on the page has the id "${id}"`;
  }
  if (!href.startsWith("/") || href.startsWith("//")) return "not an address inside the site";

  const target = new URL(href, SITE);
  const pathname = target.pathname.length > 1 ? target.pathname.replace(/\/$/, "") : target.pathname;
  const id = decodeURIComponent(target.hash.slice(1));
  if (pathname in PENDING) return null;

  for (const { route } of ROUTES) {
    const match = patternOf(route).exec(pathname);
    if (!match) continue;
    if (route.includes("[")) {
      const names = Array.from(route.matchAll(/\[([^/]+)\]/g), (part) => part[1]);
      const known = (knownParams.get(route) ?? []).some((params) => names.every((name, i) => params[name] === decodeURIComponent(match[i + 1])));
      return known ? null : `no page exists for "${pathname}"`;
    }
    if (id === "") return null;
    const page = visits.find((one) => one.url === pathname);
    if (!page || page.error) return null; // that page's own test reports the failure
    return page.ids.has(id) ? null : `the page ${pathname} has nothing with the id "${id}"`;
  }
  return existsSync(path.join(publicDir, pathname)) ? null : "no route and no public file with this address";
}

/* ------------------------------------------------------------ tests */

describe("the list of routes", () => {
  it("names every page file under src/app, and nothing else", () => {
    const onDisk = (readdirSync(appDir, { recursive: true }) as string[])
      .map((file) => file.split(path.sep).join("/"))
      .filter((file) => /(^|\/)page\.tsx$/.test(file))
      .map((file) => `/${file.replace(/\/?page\.tsx$/, "")}`)
      .sort();
    expect(onDisk).toEqual(ROUTES.map((entry) => entry.route).sort());
    expect(ROUTES).toHaveLength(16);
  });

  it("waits only for pages that are really not there yet, each with a written reason", () => {
    for (const [route, reason] of Object.entries(PENDING)) {
      expect(existsSync(path.join(appDir, route, "page.tsx")), `${route} exists now: move it from PENDING to ROUTES`).toBe(false);
      expect(reason.trim().length).toBeGreaterThan(10);
    }
  });

  it("leaves a page out only with a written reason", () => {
    for (const [route, reason] of Object.entries(EXCLUDED)) {
      expect(ROUTES.map((entry) => entry.route)).toContain(route);
      expect(reason.trim().length).toBeGreaterThan(10);
    }
  });

  it("knows at least one sign for the sign page", () => {
    expect(knownParams.get("/learn/sign/[id]")?.length).toBeGreaterThan(0);
  });
});

describe.each(ROUTES.filter((entry) => !(entry.route in EXCLUDED)))("$route", ({ route }) => {
  const mine = () => visits.filter((one) => one.route === route);

  it("renders", () => {
    expect(mine().length).toBeGreaterThan(0);
    for (const one of mine()) {
      if (one.error) throw one.error;
    }
  });

  it("has exactly one main heading, with text", () => {
    for (const one of mine()) {
      expect(one.headings, one.url).toHaveLength(1);
      expect(one.headings[0], one.url).toMatch(/\S/);
    }
  });
});

describe("pages outside the route list", () => {
  it("the not-found page and the error page render with exactly one main heading", () => {
    expect(systemVisits).toHaveLength(2);
    for (const one of systemVisits) {
      if (one.error) throw one.error;
      expect(one.headings, one.route).toHaveLength(1);
      expect(one.headings[0], one.route).toMatch(/\S/);
    }
  });
});

describe("the sign page", () => {
  it("answers an unknown sign with the not-found page", async () => {
    const page = (await ROUTES.find((entry) => entry.route === "/learn/sign/[id]")!.load()) as PageModule;
    await expect(pageTree(page.default, { params: Promise.resolve({ id: "no-such-sign" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("links", () => {
  it("in the header and the footer are found on every page", () => {
    for (const one of [...visits, ...systemVisits]) {
      if (one.error) continue;
      for (const href of [...NAV_ITEMS.map((item) => item.href), ...MORE_PAGES.map((item) => item.href), STUDIO_HREF, "/"]) {
        expect(one.hrefs, one.url).toContain(href);
      }
    }
  });

  it("in the menu are the six, in order, and the footer names every page of the menu once", () => {
    expect(NAV_ITEMS.map((item) => item.href)).toEqual(["/studio", "/my-space", "/learn", "/call", "/product", "/about"]);
    const inFooter = FOOTER_GROUPS.flatMap((group) => group.links.map((link) => link.href));
    expect([...inFooter].sort()).toEqual([...NAV_ITEMS, ...MORE_PAGES].map((item) => item.href).sort());
  });

  it("put every page at most two clicks from any other", () => {
    const fromEveryPage = new Set<string>(["/", ...NAV_ITEMS.map((item) => item.href), ...MORE_PAGES.map((item) => item.href)]);
    for (const { route } of ROUTES) {
      if (route === "/design-system") continue; // a reference for the team, not linked for the public
      if (fromEveryPage.has(route)) continue;
      const parent = [...fromEveryPage].filter((href) => href !== "/" && route.startsWith(`${href}/`));
      expect(parent, route).not.toEqual([]);
      if (route.includes("[")) continue; // sign pages are reached from the lists inside Learn ISL
      const hub = visits.find((one) => one.url === parent[0])!;
      expect(hub.hrefs, `${parent[0]} links to ${route}`).toContain(route);
    }
  });

  it("that lead nowhere are noticed by this check", () => {
    const home = visits.find((one) => one.url === "/")!;
    expect(problemWith("/", home)).toBeNull();
    expect(problemWith(`${STUDIO_HREF}?demo=simulator`, home)).toBeNull();
    expect(problemWith("/no-such-page", home)).not.toBeNull();
    expect(problemWith("/learn/sign/no-such-sign", home)).not.toBeNull();
    expect(problemWith("/learn#no-such-place", home)).not.toBeNull();
    expect(problemWith("#no-such-place", home)).not.toBeNull();
    expect(problemWith("studio", home)).not.toBeNull();
  });

  it("to places inside the site all lead somewhere that exists", () => {
    const broken: string[] = [];
    let checked = 0;
    for (const one of [...visits, ...systemVisits]) {
      for (const href of new Set(one.hrefs)) {
        checked += 1;
        const problem = problemWith(href, one);
        if (problem) broken.push(`${one.url}: "${href}" (${problem})`);
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(broken).toEqual([]);
  });
});

describe("opening a page", () => {
  it("asks no other site for anything", () => {
    const elsewhere = requested.filter((url) => new URL(url, window.location.href).origin !== window.location.origin);
    expect(elsewhere).toEqual([]);
  });
});
