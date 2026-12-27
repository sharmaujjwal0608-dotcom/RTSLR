import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Checkbox } from "@/components/ui";

afterEach(cleanup);

const box = () => screen.getByRole("checkbox", { name: "I agree" });

describe("Checkbox", () => {
  it("is ticked by its label and by the space bar", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Checkbox label="I agree" onChange={(event) => onChange(event.target.checked)} />);
    await user.click(screen.getByText("I agree"));
    expect(box()).toBeChecked();
    await user.keyboard(" ");
    expect(box()).not.toBeChecked();
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it("reads its hint, and its error in place of the hint", () => {
    const { rerender } = render(<Checkbox label="I agree" hint="You can withdraw later." />);
    expect(box()).toHaveAccessibleDescription("You can withdraw later.");
    rerender(<Checkbox label="I agree" hint="You can withdraw later." error="Tick this to send." />);
    expect(box()).toBeInvalid();
    expect(box()).toHaveAccessibleDescription("Tick this to send.");
  });

  it("follows its owner when controlled and does nothing when disabled", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Checkbox label="I agree" checked onChange={onChange} />);
    expect(box()).toBeChecked();
    rerender(<Checkbox label="I agree" checked={false} disabled onChange={onChange} />);
    expect(box()).not.toBeChecked();
    await user.click(box());
    expect(onChange).not.toHaveBeenCalled();
  });
});
