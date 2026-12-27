import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Skeleton } from "@/components/ui";

afterEach(cleanup);

describe("Skeleton", () => {
  it("draws the asked number of text lines and is hidden from screen readers", () => {
    const { container } = render(<Skeleton lines={3} />);
    expect(container.firstElementChild?.children).toHaveLength(3);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("is one shape for a block or a circle, sized by the page", () => {
    const { container } = render(<Skeleton shape="block" className="h-40" />);
    expect(container.firstElementChild?.children).toHaveLength(0);
    expect(container.firstElementChild).toHaveClass("h-40");
  });
});
