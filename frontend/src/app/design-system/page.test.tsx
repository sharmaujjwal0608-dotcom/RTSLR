import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import * as ui from "@/components/ui";
import DesignSystemPage, { metadata } from "./page";

afterEach(cleanup);

/* Shown by the site itself or not visible: the layout holds the Toaster, a Field is inside every text field. */
const NOT_LISTED = ["Toaster", "Field", "PageTransition", "SharedElement"];

describe("design system page", () => {
  it("names every component that index.ts exports", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const shown = ["page.tsx", "ComponentGallery.tsx"].map((file) => readFileSync(path.join(here, file), "utf8")).join("");
    const components = Object.keys(ui).filter((name) => /^[A-Z]/.test(name) && !NOT_LISTED.includes(name));
    expect(components.filter((name) => !new RegExp(`<${name}[\\s>]`).test(shown))).toEqual([]);
  });

  it("shows the gallery on the page, brand and ink grounds, with one h1 and no repeated id", () => {
    const { container } = render(<DesignSystemPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 3, name: "Button" })).toHaveLength(3);
    for (const tone of ["brand", "ink"]) expect(container.querySelectorAll(`[data-tone="${tone}"]`)).toHaveLength(1);
    const ids = Array.from(container.querySelectorAll("[id]"), (element) => element.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it("stays out of search engines and makes no false claim about models", () => {
    expect(metadata.robots).toMatchObject({ index: false });
    const { container } = render(<DesignSystemPage />);
    expect(container).not.toHaveTextContent(/no trained/i);
    expect(container).toHaveTextContent("experimental and none is validated");
  });
});
