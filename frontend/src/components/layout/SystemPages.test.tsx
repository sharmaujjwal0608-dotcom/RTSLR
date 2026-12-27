import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Container } from "@/components/ui";
import { I18nProvider } from "@/i18n";
import { NotFoundContent } from "./SystemPages";

afterEach(cleanup);

/** The header's logo sits in a page-wide container. A narrower, centred one would start further in. */
it("starts the page-not-found page at the same left edge as the header and every other page", () => {
  const view = render(<I18nProvider><NotFoundContent /></I18nProvider>);
  const frame = screen.getByRole("heading", { level: 1 }).parentElement!;
  const page = render(<Container>x</Container>).container.firstElementChild!;
  const widthOf = (el: Element) => [...el.classList].filter((name) => name.startsWith("max-w-"));
  expect(widthOf(frame)).toEqual(widthOf(page));
  expect(frame.classList.contains("px-gutter")).toBe(true);
  // The text still keeps a readable width.
  expect(frame.className).toContain("[&>*]:max-w-narrow");
  expect(view.getByRole("link", { name: "Go to the home page" })).toBeTruthy();
});
