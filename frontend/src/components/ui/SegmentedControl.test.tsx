import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "@/components/ui";

afterEach(cleanup);

const options = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
] as const;

const radio = (name: string) => screen.getByRole("radio", { name });

describe("SegmentedControl", () => {
  it("is a named radio group, also when the label is not shown", () => {
    render(<SegmentedControl label="Output language" hideLabel options={options} defaultValue="hi" />);
    expect(screen.getByRole("radiogroup", { name: "Output language" })).toBeInTheDocument();
    expect(radio("हिन्दी")).toBeChecked();
  });

  it("is one stop for Tab; the arrow keys move and choose", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    function Owner() {
      const [value, setValue] = useState<"en" | "hi">("en");
      return (
        <>
          <SegmentedControl
            label="Output language"
            options={options}
            value={value}
            onValueChange={(next) => {
              onValueChange(next);
              setValue(next);
            }}
          />
          <button type="button">After</button>
        </>
      );
    }
    render(<Owner />);
    await user.tab();
    expect(radio("English")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(radio("हिन्दी")).toBeChecked();
    expect(radio("हिन्दी")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    expect(onValueChange.mock.calls).toEqual([["hi"]]);
  });

  it("skips what is disabled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<SegmentedControl label="Output language" options={options} value="en" disabled onValueChange={onValueChange} />);
    await user.click(radio("हिन्दी"));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio("English")).toBeDisabled();
  });

  it("sends its value with a form", () => {
    render(
      <form data-testid="form">
        <SegmentedControl label="Output language" name="language" options={options} defaultValue="hi" />
      </form>,
    );
    expect(screen.getByTestId("form")).toHaveFormValues({ language: "hi" });
  });
});
