import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { signIdFor, SIGNS } from "@/features/learning/content";
import { I18nProvider } from "@/i18n";
import { HomePage } from "./HomePage";

afterEach(cleanup);

it("says what it is, that it is private and how to try it, before anything else", () => {
  render(<I18nProvider><HomePage /></I18nProvider>);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading.textContent?.trim()).toBe("Sign to your camera. Read it as text.");
  const hero = heading.closest("section")!;
  expect(within(hero).getByText(/experimental, so expect mistakes/)).toBeTruthy();
  expect(within(hero).getByText("Your camera picture stays in this browser.")).toBeTruthy();
  expect(within(hero).getByRole("link", { name: "Open Studio" }).getAttribute("href")).toBe("/studio");
  expect(within(hero).getByRole("link", { name: "Try without a camera" }).getAttribute("href")).toBe("/studio?demo=simulator");
  // The drawing is never passed off as recognition.
  expect(within(hero).getByText(/not live recognition/)).toBeTruthy();
});

it("links every letter to its page in Learn ISL", () => {
  render(<I18nProvider><HomePage /></I18nProvider>);
  const pages = new Set(SIGNS.map((sign) => `/learn/sign/${sign.id}`));
  const letters = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/learn/sign/"));
  expect(letters.map((a) => a.textContent).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  for (const link of letters) expect(pages.has(link.getAttribute("href")!)).toBe(true);
  expect(letters[0].getAttribute("href")).toBe(`/learn/sign/${signIdFor("alphabet", "A")}`);
});
