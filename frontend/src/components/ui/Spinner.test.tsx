import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Spinner } from "@/components/ui";

afterEach(cleanup);

describe("Spinner", () => {
  it("says what is being waited for when it has a label", () => {
    render(<Spinner label="Loading the model" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the model");
  });

  it("is silent without a label", () => {
    const { container } = render(<Spinner />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });
});
