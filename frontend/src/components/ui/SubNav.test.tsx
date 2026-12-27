import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SubNav } from "@/components/ui";

afterEach(cleanup);

const items = [
  { href: "/learn", label: "All signs" },
  { href: "/learn/practice", label: "Practice" },
];

describe("SubNav", () => {
  it("is a named navigation of links with the open page marked", () => {
    render(<SubNav label="Learn sections" items={items} current="/learn/practice" />);
    expect(screen.getByRole("navigation", { name: "Learn sections" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Practice" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "All signs" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("marks nothing on a page that is not in the list", () => {
    const { container } = render(<SubNav label="Learn sections" items={items} />);
    expect(container.querySelector("[aria-current]")).toBeNull();
  });

  it("wraps and never hides a link behind sideways scrolling", () => {
    render(<SubNav label="Learn sections" items={items} />);
    expect(screen.getByRole("list")).toHaveClass("flex-wrap");
    expect(screen.getByRole("list").closest('[class*="overflow"]')).toBeNull();
  });
});
