import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Slider } from "@/components/ui";

/**
 * Behaviour of the slider that a redesign must keep (package P-06).
 *
 * Keyboard: the slider is the browser's own range control, so the arrow, Home
 * and End keys are handled by the browser. jsdom does not act them out, so the
 * tests check what that depends on (a real range input that takes focus, with
 * its minimum, maximum and step) and what follows a change (the value text and
 * the report to the owner). If the slider ever stops being a native range
 * input, key handling has to be written and tested here.
 */

afterEach(cleanup);

const slider = (name: string) => screen.getByRole<HTMLInputElement>("slider", { name });

describe("Slider", () => {
  it("is a labelled native range input with its minimum, maximum and step", () => {
    render(<Slider label="Hold time" min={0.5} max={2.5} step={0.1} defaultValue={1.2} />);
    const control = slider("Hold time");
    expect(control.tagName).toBe("INPUT");
    expect(control.type).toBe("range");
    expect([control.min, control.max, control.step, control.value]).toEqual(["0.5", "2.5", "0.1", "1.2"]);
  });

  it("starts at its minimum when no value is given", () => {
    render(<Slider label="Volume" min={10} max={50} />);
    expect(slider("Volume").value).toBe("10");
  });

  it("can be reached with Tab", async () => {
    const user = userEvent.setup();
    render(<Slider label="Hold time" min={0.5} max={2.5} step={0.1} defaultValue={1.2} />);
    await user.tab();
    expect(slider("Hold time")).toHaveFocus();
  });

  it("says its value in words for screen readers and shows the same text", () => {
    render(<Slider label="Hold time" min={0.5} max={2.5} step={0.1} defaultValue={1.2} unit=" s" />);
    expect(slider("Hold time").getAttribute("aria-valuetext")).toBe("1.2 s");
    expect(screen.getByRole("status").textContent).toBe("1.2 s");
  });

  it("uses the formatter for both the spoken and the shown value", () => {
    render(<Slider label="Speaking speed" min={0.5} max={1.5} step={0.1} defaultValue={1} formatValue={(v) => `${v.toFixed(1)}×`} />);
    expect(slider("Speaking speed").getAttribute("aria-valuetext")).toBe("1.0×");
    expect(screen.getByRole("status").textContent).toBe("1.0×");
  });

  it("after a change, updates its value text and reports a number", () => {
    const onValueChange = vi.fn();
    render(<Slider label="Hold time" min={0.5} max={2.5} step={0.1} defaultValue={1.2} unit=" s" onValueChange={onValueChange} />);
    fireEvent.change(slider("Hold time"), { target: { value: "2" } });
    expect(onValueChange).toHaveBeenCalledWith(2);
    expect(slider("Hold time").value).toBe("2");
    expect(slider("Hold time").getAttribute("aria-valuetext")).toBe("2 s");
    expect(screen.getByRole("status").textContent).toBe("2 s");
  });

  it("when controlled, follows its owner", () => {
    function Owner() {
      const [value, setValue] = useState(0.15);
      return (
        <>
          <Slider label="Word score" min={0.05} max={0.5} step={0.05} value={value} onValueChange={setValue} formatValue={(v) => v.toFixed(2)} />
          <button type="button" onClick={() => setValue(0.15)}>
            Reset
          </button>
        </>
      );
    }
    render(<Owner />);
    fireEvent.change(slider("Word score"), { target: { value: "0.3" } });
    expect(slider("Word score").getAttribute("aria-valuetext")).toBe("0.30");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(slider("Word score").value).toBe("0.15");
    expect(slider("Word score").getAttribute("aria-valuetext")).toBe("0.15");
  });

  it("when controlled, stays put if its owner does not accept the change", () => {
    const onValueChange = vi.fn();
    render(<Slider label="Word score" min={0.05} max={0.5} step={0.05} value={0.15} onValueChange={onValueChange} />);
    fireEvent.change(slider("Word score"), { target: { value: "0.3" } });
    expect(onValueChange).toHaveBeenCalledWith(0.3);
    expect(slider("Word score").value).toBe("0.15");
  });

  it("reads its hint with the control", () => {
    render(<Slider label="Hold time" hint="How long a sign must be held." />);
    expect(slider("Hold time")).toHaveAccessibleDescription("How long a sign must be held.");
  });

  it("cannot be focused when disabled", async () => {
    const user = userEvent.setup();
    render(<Slider label="Hold time" disabled />);
    expect(slider("Hold time")).toBeDisabled();
    await user.tab();
    expect(slider("Hold time")).not.toHaveFocus();
  });
});
