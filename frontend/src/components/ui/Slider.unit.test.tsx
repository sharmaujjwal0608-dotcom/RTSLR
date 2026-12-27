import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Slider } from "@/components/ui";

/** D09-06: the unit was dropped when a formatter was given. */

afterEach(cleanup);

const shown = () => screen.getByRole("status").textContent;
const spoken = () => screen.getByRole("slider").getAttribute("aria-valuetext");

describe("Slider unit", () => {
  it("follows the formatted value, on screen and for screen readers", () => {
    render(<Slider label="Hold time" min={0.5} max={2.5} step={0.1} defaultValue={1.2} unit="s" formatValue={(v) => v.toFixed(1)} />);
    expect(shown()).toBe("1.2 s");
    expect(spoken()).toBe("1.2 s");
  });

  it.each([
    ["%", "60%"],
    ["×", "60×"],
    ["ms", "60 ms"],
    [" ms", "60 ms"],
    ["सेकंड", "60 सेकंड"],
  ])("puts a space only before a unit in letters: %s", (unit, text) => {
    render(<Slider label="Value" defaultValue={60} unit={unit} />);
    expect(shown()).toBe(text);
  });

  it("does not announce the value a second time beside the slider's own", () => {
    render(<Slider label="Value" defaultValue={60} />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "off");
  });

  it("marks an error in place of the hint, like the other fields", () => {
    render(<Slider label="Value" hint="Higher is stricter." error="Choose 10 or more." />);
    expect(screen.getByRole("slider")).toBeInvalid();
    expect(screen.getByRole("slider")).toHaveAccessibleDescription("Choose 10 or more.");
  });
});
