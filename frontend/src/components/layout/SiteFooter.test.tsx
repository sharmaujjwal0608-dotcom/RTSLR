import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { I18nProvider } from "@/i18n";
import { SiteFooter } from "./SiteFooter";
import { MORE_PAGES, NAV_ITEMS, layoutMessages } from "./navigation";

/**
 * The footer (package P-20): the capability statement from the glossary, the
 * pages in three groups, and the way to delete what this browser has stored.
 */

const renderFooter = () =>
  render(
    <I18nProvider>
      <SiteFooter />
    </I18nProvider>,
  );

const footer = () => screen.getByRole("contentinfo");
/** Each group as [heading, [link text, href][]]. */
function groups() {
  return within(footer())
    .getAllByRole("heading", { level: 2 })
    .map((heading) => {
      const list = heading.parentElement!;
      const links = within(list).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
      return [heading.textContent, links] as const;
    });
}

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("site footer", () => {
  it("is the footer the phone menu makes inert, on the teal ground", () => {
    renderFooter();
    expect(footer().hasAttribute("data-site-footer")).toBe(true);
    expect(footer().getAttribute("data-tone")).toBe("brand");
  });

  it("says what RTSLR can do today, whole, once", () => {
    renderFooter();
    expect(within(footer()).getAllByText(layoutMessages.en.capability)).toHaveLength(1);
  });

  it("has three groups: Use, Learn about it, Project", () => {
    renderFooter();
    expect(groups()).toEqual([
      ["Use", [["Studio", "/studio"], ["My space", "/my-space"], ["Learn ISL", "/learn"], ["Call", "/call"]]],
      ["Learn about it", [["How it works", "/product"], ["Use cases", "/use-cases"], ["R&D", "/research"]]],
      ["Project", [["About", "/about"], ["Credits", "/credits"]]],
    ]);
  });

  it("links to every page of the menu and to every page that is only here, and to Home", () => {
    renderFooter();
    const hrefs = within(footer()).getAllByRole("link").map((link) => link.getAttribute("href"));
    for (const item of [...NAV_ITEMS, ...MORE_PAGES]) expect(hrefs.filter((href) => href === item.href)).toHaveLength(1);
    expect(hrefs).toContain("/");
  });

  it("ends the Project group with Delete my data, at the address #local-data", () => {
    renderFooter();
    const anchor = document.getElementById("local-data")!;
    expect(footer().contains(anchor)).toBe(true);
    expect(within(anchor).getByRole("button", { name: /\S/ })).toBeTruthy();
    const project = within(footer()).getByRole("heading", { name: "Project" }).parentElement!;
    expect(within(project).getAllByRole("listitem").at(-1)).toBe(anchor);
  });

  it("is in Hindi when the interface is in Hindi", () => {
    window.localStorage.setItem("rtslr.locale", "hi");
    renderFooter();
    const hi = layoutMessages.hi;
    expect(within(footer()).getByText(hi.capability)).toBeTruthy();
    expect(groups().map(([heading]) => heading)).toEqual([hi.footerGroups.use, hi.footerGroups.learnAbout, hi.footerGroups.project]);
    for (const item of [...NAV_ITEMS, ...MORE_PAGES]) {
      expect(within(footer()).getByRole("link", { name: hi.nav[item.key] }).getAttribute("href")).toBe(item.href);
    }
  });

  it("says the same things in both languages, with no empty text", () => {
    const flat = (value: unknown): string[] =>
      typeof value === "string" ? [value] : Object.values(value as Record<string, unknown>).flatMap(flat);
    for (const text of [...flat(layoutMessages.en), ...flat(layoutMessages.hi)]) expect(text.trim()).not.toBe("");
    expect(flat(layoutMessages.hi)).toHaveLength(flat(layoutMessages.en).length);
  });
});
