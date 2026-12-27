import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Switch } from "@/components/ui";

/** Behaviour of the on/off switch that a redesign must keep (package P-06). */

afterEach(cleanup);

describe("Switch", () => {
  it("is a switch named by its label, off unless told otherwise", () => {
    render(<Switch label="Mirror the camera" />);
    expect(screen.getByRole("switch", { name: "Mirror the camera" })).not.toBeChecked();
  });

  it("starts on with defaultChecked and turns off and on with a click", async () => {
    const user = userEvent.setup();
    render(<Switch label="Mirror the camera" defaultChecked />);
    const control = screen.getByRole("switch", { name: "Mirror the camera" });
    expect(control).toBeChecked();
    await user.click(control);
    expect(control).not.toBeChecked();
    await user.click(control);
    expect(control).toBeChecked();
  });

  it("turns on when its label is clicked", async () => {
    const user = userEvent.setup();
    render(<Switch label="Mirror the camera" />);
    await user.click(screen.getByText("Mirror the camera"));
    expect(screen.getByRole("switch", { name: "Mirror the camera" })).toBeChecked();
  });

  it("can be reached with Tab and turned with the space bar", async () => {
    const user = userEvent.setup();
    render(<Switch label="Mirror the camera" />);
    const control = screen.getByRole("switch", { name: "Mirror the camera" });
    await user.tab();
    expect(control).toHaveFocus();
    await user.keyboard(" ");
    expect(control).toBeChecked();
    await user.keyboard(" ");
    expect(control).not.toBeChecked();
  });

  it("when controlled, reports the new state and shows what its owner says", async () => {
    const user = userEvent.setup();
    const reported = vi.fn();
    function Owner() {
      const [on, setOn] = useState(false);
      return (
        <Switch
          label="Keep history"
          checked={on}
          onChange={(event) => {
            reported(event.target.checked);
            setOn(event.target.checked);
          }}
        />
      );
    }
    render(<Owner />);
    const control = screen.getByRole("switch", { name: "Keep history" });
    await user.click(control);
    expect(reported).toHaveBeenLastCalledWith(true);
    expect(control).toBeChecked();
    await user.click(control);
    expect(reported).toHaveBeenLastCalledWith(false);
    expect(control).not.toBeChecked();
  });

  it("stays as it is when its owner does not accept the change", async () => {
    const user = userEvent.setup();
    render(<Switch label="Keep history" checked={false} onChange={() => {}} />);
    const control = screen.getByRole("switch", { name: "Keep history" });
    await user.click(control);
    expect(control).not.toBeChecked();
  });

  it("reads its hint with the control", () => {
    render(<Switch label="Keep history" hint="Stored only in this browser." />);
    expect(screen.getByRole("switch", { name: "Keep history" })).toHaveAccessibleDescription("Stored only in this browser.");
  });

  it("cannot be turned or focused when disabled", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Switch label="Track face" disabled onChange={onChange} />);
    const control = screen.getByRole("switch", { name: "Track face" });
    expect(control).toBeDisabled();
    await user.click(control);
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
    expect(control).not.toBeChecked();
    expect(control).not.toHaveFocus();
  });

  it("uses the id it is given", () => {
    render(<Switch label="Keep history" id="keep" />);
    expect(screen.getByRole("switch", { name: "Keep history" }).id).toBe("keep");
  });
});
