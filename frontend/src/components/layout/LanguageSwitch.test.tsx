import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { I18nProvider, LOCALES, defineMessages, useMessages } from "@/i18n";
import { LanguageSwitch } from "./LanguageSwitch";

/**
 * Behaviour of the English / Hindi switch that a redesign must keep (package
 * P-06): one pressed button per language, the page language follows it, and
 * the choice is remembered in this browser.
 */

const LOCALE_KEY = "rtslr.locale";

const probe = defineMessages({ en: { word: "one" }, hi: { word: "एक" } });
function Probe() {
  return <p data-testid="probe">{useMessages(probe).word}</p>;
}

function renderSwitch() {
  render(
    <I18nProvider>
      <LanguageSwitch />
      <Probe />
    </I18nProvider>,
  );
  const group = screen.getByRole("group", { name: /\S/ });
  const buttons = within(group).getAllByRole("button");
  const button = (code: string) => {
    const found = buttons.find((one) => one.lang === code);
    if (!found) throw new Error(`No button for language ${code}`);
    return found;
  };
  return { group, buttons, button };
}

const pressed = (button: HTMLElement) => button.getAttribute("aria-pressed");
const shownWord = () => screen.getByTestId("probe").textContent;

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = "en";
});

afterEach(cleanup);

describe("LanguageSwitch", () => {
  it("is a named group with one button per language, each marked with its language", () => {
    const { buttons } = renderSwitch();
    expect(buttons.map((one) => one.lang)).toEqual(LOCALES.map((locale) => locale.code));
    for (const one of buttons) expect(one.getAttribute("aria-label") ?? one.textContent).toMatch(/\S/);
  });

  it("starts in English", () => {
    const { button } = renderSwitch();
    expect(pressed(button("en"))).toBe("true");
    expect(pressed(button("hi"))).toBe("false");
    expect(document.documentElement.lang).toBe("en");
    expect(shownWord()).toBe("one");
  });

  it("switches the interface, the page language and the pressed button, and saves the choice", async () => {
    const user = userEvent.setup();
    const { button } = renderSwitch();

    await user.click(button("hi"));
    expect(pressed(button("hi"))).toBe("true");
    expect(pressed(button("en"))).toBe("false");
    expect(document.documentElement.lang).toBe("hi");
    expect(shownWord()).toBe("एक");
    expect(window.localStorage.getItem(LOCALE_KEY)).toBe("hi");

    await user.click(button("en"));
    expect(pressed(button("en"))).toBe("true");
    expect(document.documentElement.lang).toBe("en");
    expect(shownWord()).toBe("one");
    expect(window.localStorage.getItem(LOCALE_KEY)).toBe("en");
  });

  it("opens in the saved language", () => {
    window.localStorage.setItem(LOCALE_KEY, "hi");
    const { button } = renderSwitch();
    expect(pressed(button("hi"))).toBe("true");
    expect(document.documentElement.lang).toBe("hi");
    expect(shownWord()).toBe("एक");
  });

  it("opens in English when the saved value is not a known language", () => {
    window.localStorage.setItem(LOCALE_KEY, "fr");
    const { button } = renderSwitch();
    expect(pressed(button("en"))).toBe("true");
    expect(shownWord()).toBe("one");
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    const { button } = renderSwitch();
    await user.tab();
    expect(document.activeElement).toBe(button("en"));
    await user.tab();
    expect(document.activeElement).toBe(button("hi"));
    await user.keyboard("{Enter}");
    expect(pressed(button("hi"))).toBe("true");
    expect(shownWord()).toBe("एक");
  });
});
