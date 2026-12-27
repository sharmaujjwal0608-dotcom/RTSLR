import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Breadcrumb } from "@/components/ui";

afterEach(cleanup);

describe("Breadcrumb", () => {
  it("links the levels above and marks the current page", () => {
    render(
      <Breadcrumb
        label="You are here"
        items={[{ label: "Learn ISL", href: "/learn" }, { label: "Everyday words", href: "/learn/everyday" }, { label: "Hello" }]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "You are here" });
    expect(within(nav).getAllByRole("listitem")).toHaveLength(3);
    expect(within(nav).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/learn", "/learn/everyday"]);
    expect(within(nav).getByText("Hello")).toHaveAttribute("aria-current", "page");
  });
});
