import { act, cleanup, render, waitFor } from "@testing-library/react";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SIGNS } from "@/features/learning/content";
import { I18nProvider, useI18n, type Locale } from "@/i18n";
import { LOCALE_KEY } from "@/lib/storageKeys";
import { LocalisedTitle } from "./LocalisedTitle";
import { HINDI_NOT_FOUND, HINDI_SIGN_NOT_FOUND, HINDI_TITLES, hindiTitle } from "./pageTitles";

/** The browser tab title in Hindi: one for every page, and applied without fighting the title Next.js writes. */

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../app");

/** Every page file under src/app, as its route: the same list app/routes.test.tsx checks ROUTES against. */
function routesOnDisk(dir = appDir, route = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return entry.name === "api" ? [] : routesOnDisk(path.join(dir, entry.name), `${route}/${entry.name}`);
    return entry.name === "page.tsx" ? [route || "/"] : [];
  });
}

describe("the list of Hindi titles", () => {
  it("has a title for every page, and none for a page that does not exist", () => {
    expect(Object.keys(HINDI_TITLES).sort()).toEqual(routesOnDisk().sort());
  });

  it("is written in Hindi and names the site", () => {
    for (const title of Object.values(HINDI_TITLES)) {
      expect(title).toMatch(/[\u0900-\u097F]/);
      expect(title).toContain("RTSLR");
    }
  });

  it("gives a sign page the sign's own Hindi word", () => {
    const sign = SIGNS.find((one) => one.kind !== "letter")!;
    const title = hindiTitle(`/learn/sign/${sign.id}`, sign.hi)!;
    expect(title.startsWith(`${sign.hi} — `)).toBe(true);
    expect(title).not.toContain("{sign}");
    expect(hindiTitle(`/learn/sign/${sign.id}`)).toBeNull(); // not known yet: the title is left alone
    expect(hindiTitle("/learn/sign/no-such-sign", null)).toBe(HINDI_SIGN_NOT_FOUND);
  });

  it("ignores a slash at the end and says so when there is no such page", () => {
    expect(hindiTitle("/call/")).toBe(HINDI_TITLES["/call"]);
    expect(hindiTitle("/nowhere")).toBe(HINDI_NOT_FOUND);
  });
});

describe("the title in the browser tab", () => {
  let setLocale: (locale: Locale) => void = () => {};
  function Switch() {
    setLocale = useI18n().setLocale;
    return null;
  }
  const page = (pathname: string) => (
    <I18nProvider>
      <Switch />
      <LocalisedTitle pathname={pathname} />
    </I18nProvider>
  );
  /** What Next.js does on the first load and after a move to another page. */
  const nextWrites = (title: string) => act(async () => void (document.title = title));

  beforeEach(() => {
    window.localStorage.clear();
    document.title = "Call — RTSLR";
  });
  afterEach(cleanup);

  it("stays English while the interface is in English", () => {
    render(page("/call"));
    expect(document.title).toBe("Call — RTSLR");
  });

  it("is Hindi for a person who chose Hindi, also right after loading", async () => {
    window.localStorage.setItem(LOCALE_KEY, "hi");
    render(page("/call"));
    await waitFor(() => expect(document.title).toBe(HINDI_TITLES["/call"]));
  });

  it("follows the language switch both ways", async () => {
    render(page("/call"));
    act(() => setLocale("hi"));
    expect(document.title).toBe(HINDI_TITLES["/call"]);
    act(() => setLocale("en"));
    expect(document.title).toBe("Call — RTSLR");
  });

  it("is Hindi again after every move to another page, whether Next.js writes its title before or after", async () => {
    window.localStorage.setItem(LOCALE_KEY, "hi");
    const view = render(page("/call"));
    await waitFor(() => expect(document.title).toBe(HINDI_TITLES["/call"]));

    // The page changes first, the English title arrives a moment later.
    view.rerender(page("/about"));
    expect(document.title).toBe(HINDI_TITLES["/about"]);
    await nextWrites("About — RTSLR");
    await waitFor(() => expect(document.title).toBe(HINDI_TITLES["/about"]));

    // The English title arrives first.
    await nextWrites("Studio — RTSLR");
    view.rerender(page("/studio"));
    await waitFor(() => expect(document.title).toBe(HINDI_TITLES["/studio"]));

    // Back in English the title Next.js wrote last is shown, not an older one.
    act(() => setLocale("en"));
    expect(document.title).toBe("Studio — RTSLR");
  });

  it("names the sign in Hindi on a sign page", async () => {
    const sign = SIGNS.find((one) => one.kind !== "letter")!;
    window.localStorage.setItem(LOCALE_KEY, "hi");
    document.title = `${sign.en} — Learn ISL — RTSLR`;
    render(page(`/learn/sign/${sign.id}`));
    await waitFor(() => expect(document.title).toBe(hindiTitle(`/learn/sign/${sign.id}`, sign.hi)));
  });
});
