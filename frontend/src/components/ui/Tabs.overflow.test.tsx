import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Tabs } from "@/components/ui";

/**
 * V-01: the fifth Studio tab was cut off. The list now wraps. jsdom has no
 * layout, so these tests hold the rule that makes it work: nothing around the
 * tabs scrolls or clips, and the row may break. How it looks at 350 and 400 px
 * has to be checked in a browser.
 */

afterEach(cleanup);

const items = ["Transcript", "Model", "Train", "Settings", "History"].map((label) => ({
  id: label.toLowerCase(),
  label,
  content: <p>{label} panel</p>,
}));

describe.each(["pill", "underline"] as const)("Tabs with many labels (%s)", (variant) => {
  it("wraps instead of scrolling or clipping", () => {
    render(<Tabs items={items} label="Studio panels" variant={variant} />);
    const list = screen.getByRole("tablist");
    expect(list).toHaveClass("flex-wrap", "max-w-full");
    expect(list.closest('[class*="overflow"]')).toBeNull();
    expect(list.className).not.toMatch(/min-w-max|whitespace-nowrap/);
    for (const tab of screen.getAllByRole("tab")) expect(tab.className).not.toContain("whitespace-nowrap");
  });

  it("is 44 px high on touch", () => {
    render(<Tabs items={items} label="Studio panels" variant={variant} />);
    for (const tab of screen.getAllByRole("tab")) expect(tab.className).toMatch(/(^|\s)(pointer-coarse:)?min-h-11(\s|$)/);
  });
});

describe("Tabs underline mark", () => {
  it("is under the selected tab only and hidden from screen readers", () => {
    render(<Tabs items={items} label="Studio panels" variant="underline" defaultValue="train" />);
    const marks = document.querySelectorAll(".motion-tab-indicator");
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveAttribute("aria-hidden", "true");
    expect(marks[0].closest('[role="tab"]')).toBe(screen.getByRole("tab", { name: "Train" }));
  });
});
