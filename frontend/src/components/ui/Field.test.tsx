import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Field, Input, Select } from "@/components/ui";

/**
 * Behaviour of the form fields that a redesign must keep (package P-06):
 * every control has a label, its hint or error is read with it, and an error
 * marks the control as invalid.
 */

afterEach(cleanup);

describe("Input", () => {
  it("is found by its label", () => {
    render(<Input label="Sign label" />);
    expect(screen.getByLabelText("Sign label")).toBe(screen.getByRole("textbox", { name: "Sign label" }));
  });

  it("gives focus to the control when its label is clicked", async () => {
    const user = userEvent.setup();
    render(<Input label="Sign label" />);
    await user.click(screen.getByText("Sign label"));
    expect(screen.getByRole("textbox", { name: "Sign label" })).toHaveFocus();
  });

  it("reads the hint with the control", () => {
    render(<Input label="Room code" hint="Six letters." />);
    const input = screen.getByRole("textbox", { name: "Room code" });
    expect(input).toHaveAccessibleDescription("Six letters.");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("shows the error in place of the hint and marks the control invalid", () => {
    render(<Input label="Room code" hint="Six letters." error="Enter six letters." />);
    const input = screen.getByRole("textbox", { name: "Room code" });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Enter six letters.");
    expect(screen.queryByText("Six letters.")).toBeNull();
  });

  it("keeps a description it was given and adds its own hint or error to it", () => {
    const { rerender } = render(
      <>
        <Input label="Room code" hint="Six letters." aria-describedby="more" />
        <p id="more">Shared with one person.</p>
      </>,
    );
    const input = screen.getByRole("textbox", { name: "Room code" });
    expect(input).toHaveAccessibleDescription("Shared with one person. Six letters.");

    rerender(
      <>
        <Input label="Room code" hint="Six letters." error="Enter six letters." aria-describedby="more" />
        <p id="more">Shared with one person.</p>
      </>,
    );
    expect(input).toHaveAccessibleDescription("Shared with one person. Enter six letters.");
  });

  it("uses the id it is given", () => {
    render(<Input label="Room code" id="room" />);
    expect(screen.getByLabelText("Room code").id).toBe("room");
  });

  it("reports typing and takes ordinary input attributes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Input label="Sign label" maxLength={3} onChange={onChange} />);
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Sign label" });
    await user.type(input, "HELLO");
    expect(input.value).toBe("HEL");
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("cannot be typed in when disabled", async () => {
    const user = userEvent.setup();
    render(<Input label="Sign label" disabled />);
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Sign label" });
    expect(input).toBeDisabled();
    await user.type(input, "A");
    expect(input.value).toBe("");
  });
});

describe("Select", () => {
  const options = [
    { value: "a", label: "Stage A" },
    { value: "b", label: "Stage B" },
    { value: "none", label: "Not available", disabled: true },
  ];

  it("is a labelled list box with one option per entry", () => {
    render(<Select label="Recognition model" options={options} defaultValue="a" />);
    const select = screen.getByRole<HTMLSelectElement>("combobox", { name: "Recognition model" });
    expect(select.tagName).toBe("SELECT");
    expect(screen.getAllByRole<HTMLOptionElement>("option").map((option) => [option.value, option.textContent])).toEqual([
      ["a", "Stage A"],
      ["b", "Stage B"],
      ["none", "Not available"],
    ]);
    expect(select.value).toBe("a");
  });

  it("reports the value a person chooses", async () => {
    const user = userEvent.setup();
    const chosen = vi.fn();
    render(<Select label="Recognition model" options={options} defaultValue="a" onChange={(event) => chosen(event.target.value)} />);
    await user.selectOptions(screen.getByRole("combobox", { name: "Recognition model" }), "Stage B");
    expect(chosen).toHaveBeenCalledWith("b");
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Recognition model" }).value).toBe("b");
  });

  it("marks a disabled option and does not let it be chosen", async () => {
    const user = userEvent.setup();
    const chosen = vi.fn();
    render(<Select label="Recognition model" options={options} defaultValue="a" onChange={(event) => chosen(event.target.value)} />);
    expect(screen.getByRole("option", { name: "Not available" })).toBeDisabled();
    expect(screen.getByRole("option", { name: "Stage B" })).toBeEnabled();

    await user.selectOptions(screen.getByRole("combobox", { name: "Recognition model" }), "Not available").catch(() => {});
    expect(chosen).not.toHaveBeenCalled();
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Recognition model" }).value).toBe("a");
  });

  it("follows its owner when controlled", () => {
    const { rerender } = render(<Select label="Recognition model" options={options} value="a" onChange={() => {}} />);
    rerender(<Select label="Recognition model" options={options} value="b" onChange={() => {}} />);
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Recognition model" }).value).toBe("b");
  });

  it("takes option elements as children instead of a list", () => {
    render(
      <Select label="Output language" defaultValue="hi">
        <option value="en">English</option>
        <option value="hi">Hindi</option>
      </Select>,
    );
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Output language" }).value).toBe("hi");
    expect(screen.getAllByRole("option")).toHaveLength(2);
  });

  it("reads its hint, and its error in place of the hint", () => {
    const { rerender } = render(<Select label="Recognition model" options={options} hint="Runs in this browser." />);
    const select = screen.getByRole("combobox", { name: "Recognition model" });
    expect(select).toHaveAccessibleDescription("Runs in this browser.");
    expect(select).toBeValid();

    rerender(<Select label="Recognition model" options={options} hint="Runs in this browser." error="Choose a model." />);
    expect(select).toBeInvalid();
    expect(select).toHaveAccessibleDescription("Choose a model.");
  });

  it("cannot be changed when disabled", () => {
    render(<Select label="Recognition model" options={options} defaultValue="a" disabled />);
    expect(screen.getByRole("combobox", { name: "Recognition model" })).toBeDisabled();
  });

  it("keeps a description it was given and adds its own hint to it", () => {
    render(
      <>
        <Select label="Recognition model" options={options} hint="Runs in this browser." aria-describedby="more" />
        <p id="more">Seven models.</p>
      </>,
    );
    expect(screen.getByRole("combobox", { name: "Recognition model" })).toHaveAccessibleDescription(
      "Seven models. Runs in this browser.",
    );
  });
});

describe("Field around a custom control", () => {
  it("labels the control with the given id and shows what sits beside the label", () => {
    render(
      <Field label="Speaking speed" htmlFor="speed" labelAside="1.0×" hint="Slower is clearer.">
        <input id="speed" type="range" aria-describedby="speed-hint" />
      </Field>,
    );
    const control = screen.getByLabelText("Speaking speed");
    expect(control.id).toBe("speed");
    expect(control).toHaveAccessibleDescription("Slower is clearer.");
    expect(screen.getByText("1.0×")).toBeTruthy();
  });

  it("puts the error where the control's description points", () => {
    render(
      <Field label="Speaking speed" htmlFor="speed" hint="Slower is clearer." error="Pick a speed.">
        <input id="speed" aria-describedby="speed-error" />
      </Field>,
    );
    expect(screen.getByLabelText("Speaking speed")).toHaveAccessibleDescription("Pick a speed.");
    expect(screen.queryByText("Slower is clearer.")).toBeNull();
  });

  it("keeps the label for a change event from the control", () => {
    const onChange = vi.fn();
    render(
      <Field label="Count" htmlFor="count">
        <input id="count" onChange={onChange} />
      </Field>,
    );
    fireEvent.change(screen.getByLabelText("Count"), { target: { value: "5" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
