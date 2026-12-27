import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Progress } from "@/components/ui";

afterEach(cleanup);

const bar = () => screen.getByRole("progressbar");

describe("Progress", () => {
  it("has a name, a range and its value as a percentage", () => {
    render(<Progress label="Hold the sign" value={0.5} max={2} />);
    expect(screen.getByRole("progressbar", { name: "Hold the sign" })).toBe(bar());
    expect(bar()).toHaveAttribute("aria-valuemin", "0");
    expect(bar()).toHaveAttribute("aria-valuemax", "2");
    expect(bar()).toHaveAttribute("aria-valuenow", "0.5");
    expect(bar()).toHaveAttribute("aria-valuetext", "25%");
  });

  it("scales the fill and leaves its width alone", () => {
    render(<Progress label="Samples" value={12} max={24} />);
    const fill = bar().firstElementChild as HTMLElement;
    expect(fill.style.transform).toBe("scaleX(0.5)");
    expect(fill.style.width).toBe("");
  });

  it("stays inside its range", () => {
    const { rerender } = render(<Progress label="Samples" value={140} />);
    expect(bar()).toHaveAttribute("aria-valuenow", "100");
    rerender(<Progress label="Samples" value={-3} />);
    expect(bar()).toHaveAttribute("aria-valuenow", "0");
  });

  it("says and shows the value in the caller's words", () => {
    render(<Progress label="Samples" value={12} max={24} valueText="12 of 24" showValue />);
    expect(bar()).toHaveAttribute("aria-valuetext", "12 of 24");
    expect(screen.getByText("12 of 24")).toBeInTheDocument();
  });

  it("gives no value while the length is unknown", () => {
    render(<Progress label="Loading the model" />);
    expect(bar()).not.toHaveAttribute("aria-valuenow");
    expect(bar()).not.toHaveAttribute("aria-valuetext");
  });

  it("keeps its name when the label is hidden", () => {
    render(<Progress label="Hold the sign" hideLabel value={10} />);
    expect(screen.getByRole("progressbar", { name: "Hold the sign" })).toBeInTheDocument();
  });
});
