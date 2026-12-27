import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { I18nProvider } from "@/i18n";
import { THEME_KEY } from "@/lib/theme";
import { ThemeSwitch } from "./ThemeSwitch";

/**
 * Behaviour of the light/dark switch that a redesign must keep (package P-06):
 * the saved choice wins, the device setting is the fallback, and the choice is
 * remembered in this browser.
 */

/** Stands in for the device's "prefers dark" setting, which jsdom does not have. */
function installDevice(prefersDark: boolean) {
  const listeners = new Set<() => void>();
  const state = { dark: prefersDark };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      media: query,
      get matches() {
        return query.includes("prefers-color-scheme: dark") ? state.dark : false;
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }),
  });
  return {
    change(dark: boolean) {
      state.dark = dark;
      act(() => listeners.forEach((listener) => listener()));
    },
    listenerCount: () => listeners.size,
  };
}

const theme = () => document.documentElement.dataset.theme;
const renderSwitch = () =>
  render(
    <I18nProvider>
      <ThemeSwitch />
    </I18nProvider>,
  );

beforeEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "matchMedia");
});

describe("ThemeSwitch", () => {
  it("follows the device when nothing is saved", () => {
    installDevice(true);
    renderSwitch();
    expect(theme()).toBe("dark");
    cleanup();

    installDevice(false);
    renderSwitch();
    expect(theme()).toBe("light");
  });

  it("uses the saved choice over the device setting", () => {
    installDevice(true);
    window.localStorage.setItem(THEME_KEY, "light");
    renderSwitch();
    expect(theme()).toBe("light");
  });

  it("ignores a saved value that is neither light nor dark", () => {
    installDevice(true);
    window.localStorage.setItem(THEME_KEY, "blue");
    renderSwitch();
    expect(theme()).toBe("dark");
  });

  it("is one named button that switches the theme and saves the choice", async () => {
    const user = userEvent.setup();
    installDevice(false);
    renderSwitch();
    const button = screen.getByRole("button", { name: /\S/ });

    await user.click(button);
    expect(theme()).toBe("dark");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");

    await user.click(button);
    expect(theme()).toBe("light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    installDevice(false);
    renderSwitch();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button"));
    await user.keyboard("{Enter}");
    expect(theme()).toBe("dark");
    await user.keyboard(" ");
    expect(theme()).toBe("light");
  });

  it("follows a change of the device setting until a choice is saved", async () => {
    const user = userEvent.setup();
    const device = installDevice(false);
    renderSwitch();
    device.change(true);
    expect(theme()).toBe("dark");

    await user.click(screen.getByRole("button")); // chooses light
    device.change(false);
    device.change(true);
    expect(theme()).toBe("light");
  });

  it("follows a choice made in another tab", () => {
    installDevice(false);
    renderSwitch();
    window.localStorage.setItem(THEME_KEY, "dark");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_KEY }));
    });
    expect(theme()).toBe("dark");

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "something.else" }));
    });
    expect(theme()).toBe("dark");
  });

  it("stops listening to the device when it leaves the page", () => {
    const device = installDevice(false);
    const view = renderSwitch();
    expect(device.listenerCount()).toBe(1);
    view.unmount();
    expect(device.listenerCount()).toBe(0);
  });
});
