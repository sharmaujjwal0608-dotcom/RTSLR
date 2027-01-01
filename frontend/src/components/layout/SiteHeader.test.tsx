import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";

/**
 * Behaviour of the site header and its phone menu that a redesign must keep
 * (package P-06): the menu opens from one button, keeps keyboard focus inside
 * the header while open, closes with Escape and gives focus back.
 *
 * jsdom has no layout and no media queries, so two things are stood in for:
 * the screen width, and "is this element shown" (here: not inside a hidden
 * element). Nothing is looked up by class name.
 */

const h = vi.hoisted(() => ({ pathname: "/" as string | null }));

vi.mock("next/navigation", () => ({ usePathname: () => h.pathname }));

import { SiteHeader } from "./SiteHeader";
import { MORE_PAGES, NAV_ITEMS, STUDIO_HREF, layoutMessages } from "./navigation";

/** Screen width: `wide` answers every min-width query. Dark mode is off. */
function installScreen(wide: boolean) {
  const listeners = new Set<() => void>();
  const state = { wide };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      media: query,
      get matches() {
        return query.includes("min-width") ? state.wide : false;
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }),
  });
  return {
    resize(nextWide: boolean) {
      state.wide = nextWide;
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

const page = () => (
  <I18nProvider>
    <SiteHeader />
    <main id="main">
      <a href="/somewhere">A link in the page</a>
    </main>
    <footer data-site-footer="">
      <a href="/elsewhere">A link in the footer</a>
    </footer>
  </I18nProvider>
);

function renderPage() {
  const view = render(page());
  return {
    ...view,
    goTo(pathname: string) {
      h.pathname = pathname;
      view.rerender(page());
    },
  };
}

const header = () => screen.getByRole("banner");
/** The one button that says whether something it controls is open. */
function menuButton(): HTMLElement {
  const found = within(header())
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("aria-expanded") && button.hasAttribute("aria-controls"));
  expect(found).toHaveLength(1);
  return found[0];
}
const menu = () => document.getElementById(menuButton().getAttribute("aria-controls") ?? "")!;
const isOpen = () => menuButton().getAttribute("aria-expanded") === "true";
/** Links and buttons of the header a keyboard can reach right now, in order. */
const reachable = () =>
  Array.from(header().querySelectorAll<HTMLElement>("a[href], button:not([disabled])")).filter(
    (element) => element.closest("[hidden]") === null,
  );
const pressTab = (shift = false) => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", shiftKey: shift });
const hrefs = (root: HTMLElement) => within(root).getAllByRole("link").map((link) => link.getAttribute("href"));

let screenSize: ReturnType<typeof installScreen>;

beforeEach(() => {
  h.pathname = "/";
  screenSize = installScreen(false);
  // "Shown" for the header's focus handling: anything that is not inside a hidden element.
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(function (this: HTMLElement) {
    return (this.closest("[hidden]") ? [] : [{}]) as unknown as DOMRectList;
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "matchMedia");
  document.body.style.overflow = "";
});

describe("site header", () => {
  it("links to every main page and to the Studio", () => {
    renderPage();
    const links = hrefs(header());
    for (const item of NAV_ITEMS) expect(links).toContain(item.href);
    expect(links).toContain(STUDIO_HREF);
    expect(links).toContain("/");
  });

  it("marks the link of the current section, and only that one", () => {
    const view = renderPage();
    view.goTo("/learn/alphabet");
    const current = within(header())
      .getAllByRole("link", { hidden: true })
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.length).toBeGreaterThan(0);
    expect(new Set(current.map((link) => link.getAttribute("href")))).toEqual(new Set(["/learn"]));
  });

  it("does not mark Home as current on other pages", () => {
    const view = renderPage();
    view.goTo("/product");
    const current = within(header())
      .getAllByRole("link", { hidden: true })
      .filter((link) => link.getAttribute("aria-current") === "page")
      .map((link) => link.getAttribute("href"));
    expect(current).not.toContain("/");
    expect(current).toContain("/product");
  });
});

describe("the menu of six (package P-20)", () => {
  const mainNav = () => within(header()).getAllByRole("navigation", { hidden: true })[0];

  it("lists Studio, My space, Learn ISL, Call, How it works and About, in that order", () => {
    renderPage();
    expect(NAV_ITEMS.map((item) => item.href)).toEqual(["/studio", "/my-space", "/learn", "/call", "/product", "/about"]);
    const links = within(mainNav()).getAllByRole("link", { hidden: true });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(NAV_ITEMS.map((item) => item.href));
    expect(links.map((link) => link.textContent)).toEqual(["Studio", "My space", "Learn ISL", "Call", "How it works", "About"]);
  });

  it("names the five in Hindi when the interface is in Hindi", () => {
    window.localStorage.setItem("rtslr.locale", "hi");
    try {
      renderPage();
      const names = within(mainNav()).getAllByRole("link", { hidden: true }).map((link) => link.textContent);
      expect(names).toEqual(NAV_ITEMS.map((item) => layoutMessages.hi.nav[item.key]));
      for (const name of names) expect(name).toMatch(/\S/);
    } finally {
      window.localStorage.clear();
    }
  });

  it("marks the Studio as the current page in the Studio", () => {
    const view = renderPage();
    view.goTo("/studio");
    const current = within(header())
      .getAllByRole("link", { hidden: true })
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.length).toBeGreaterThan(0);
    expect(new Set(current.map((link) => link.getAttribute("href")))).toEqual(new Set([STUDIO_HREF]));
  });

  it("has the Open Studio button on every page but the Studio", () => {
    const view = renderPage();
    const button = () => within(header()).queryByRole("link", { name: layoutMessages.en.openStudio, hidden: true });
    expect(button()?.getAttribute("href")).toBe(STUDIO_HREF);
    view.goTo("/studio");
    expect(button()).toBeNull();
    view.goTo("/learn");
    expect(button()).not.toBeNull();
  });

  it("keeps language and theme in the bar while the menu is closed", () => {
    renderPage();
    const group = within(header()).getAllByRole("group", { hidden: true })[0];
    expect(menu().contains(group)).toBe(false);
    expect(group.closest("[hidden]")).toBeNull();
  });
});

describe("phone menu", () => {
  it("also holds the footer pages, the language switch and the theme switch", () => {
    renderPage();
    fireEvent.click(menuButton());
    const links = hrefs(menu());
    for (const item of MORE_PAGES) expect(links).toContain(item.href);
    // The five come first, the footer pages after them.
    expect(links.slice(0, NAV_ITEMS.length)).toEqual(NAV_ITEMS.map((item) => item.href));

    const group = within(menu()).getByRole("group", { name: layoutMessages.en.language });
    expect(within(group).getAllByRole("button")).toHaveLength(2);
    expect(within(menu()).getByRole("button", { name: /dark mode/ })).toBeTruthy();
    // One copy of each control can be reached, not two.
    const shownGroups = within(header()).getAllByRole("group", { hidden: true }).filter((one) => one.closest("[hidden]") === null);
    expect(shownGroups).toEqual([group]);
  });


  it("is closed at first, behind one button that names what it controls", () => {
    renderPage();
    expect(isOpen()).toBe(false);
    expect(menu()).not.toBeNull();
    expect(menu().closest("[hidden]")).not.toBeNull();
    expect(menuButton().textContent).toMatch(/\S/);
  });

  it("opens with every main page and the Studio, and moves focus into the menu", () => {
    renderPage();
    fireEvent.click(menuButton());

    expect(isOpen()).toBe(true);
    expect(menu().closest("[hidden]")).toBeNull();
    expect(within(menu()).getByRole("navigation", { name: /\S/ })).toBeTruthy();
    const links = hrefs(menu());
    for (const item of NAV_ITEMS) expect(links).toContain(item.href);
    expect(links).toContain(STUDIO_HREF);
    expect(menu().contains(document.activeElement)).toBe(true);
  });

  it("keeps the page behind it out of reach and stops it scrolling while open", () => {
    renderPage();
    const main = screen.getByRole("main");
    const footer = screen.getByRole("contentinfo");
    fireEvent.click(menuButton());
    expect(main.inert).toBe(true);
    expect(footer.inert).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(main.inert).toBe(false);
    expect(footer.inert).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps Tab inside the header: after the last control comes the first", () => {
    renderPage();
    fireEvent.click(menuButton());
    const controls = reachable();
    const first = controls[0];
    const last = controls[controls.length - 1];
    expect(menu().contains(last)).toBe(true);

    last.focus();
    pressTab();
    expect(document.activeElement).toBe(first);
  });

  it("keeps Shift+Tab inside the header: before the first control comes the last", () => {
    renderPage();
    fireEvent.click(menuButton());
    const controls = reachable();
    controls[0].focus();
    pressTab(true);
    expect(document.activeElement).toBe(controls[controls.length - 1]);
  });

  it("pulls focus back into the header if it was somewhere else", () => {
    renderPage();
    fireEvent.click(menuButton());
    (document.activeElement as HTMLElement).blur();
    expect(header().contains(document.activeElement)).toBe(false);
    pressTab();
    expect(document.activeElement).toBe(reachable()[0]);
  });

  it("leaves Tab alone between controls in the middle", () => {
    renderPage();
    fireEvent.click(menuButton());
    const controls = reachable();
    const middle = controls[1];
    middle.focus();
    const notStopped = pressTab();
    expect(notStopped).toBe(true);
    expect(document.activeElement).toBe(middle);
  });

  it("closes with Escape and gives focus back to the menu button", () => {
    renderPage();
    fireEvent.click(menuButton());
    expect(document.activeElement).not.toBe(menuButton());

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(isOpen()).toBe(false);
    expect(menu().closest("[hidden]")).not.toBeNull();
    expect(document.activeElement).toBe(menuButton());
  });

  it("closes when its button is pressed again", () => {
    renderPage();
    fireEvent.click(menuButton());
    fireEvent.click(menuButton());
    expect(isOpen()).toBe(false);
    expect(menu().closest("[hidden]")).not.toBeNull();
  });

  it("closes when a destination in the menu is chosen", () => {
    renderPage();
    fireEvent.click(menuButton());
    // jsdom cannot load another page: let the click reach the menu, then stop it there.
    const stay = (event: Event) => event.preventDefault();
    document.addEventListener("click", stay);
    try {
      fireEvent.click(within(menu()).getAllByRole("link")[1]);
    } finally {
      document.removeEventListener("click", stay);
    }
    expect(isOpen()).toBe(false);
  });

  it("closes when the page changes", () => {
    const view = renderPage();
    fireEvent.click(menuButton());
    expect(isOpen()).toBe(true);
    view.goTo("/product");
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("main").inert).toBe(false);
  });

  it("closes when the screen becomes wide enough for the full navigation", () => {
    renderPage();
    fireEvent.click(menuButton());
    expect(isOpen()).toBe(true);
    screenSize.resize(true);
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("main").inert).toBe(false);
  });

  it("does nothing on Escape or Tab while closed", () => {
    renderPage();
    const pageLink = screen.getByRole("link", { name: "A link in the page" });
    pageLink.focus();
    expect(pressTab()).toBe(true);
    fireEvent.keyDown(pageLink, { key: "Escape" });
    expect(document.activeElement).toBe(pageLink);
    expect(isOpen()).toBe(false);
  });
});
