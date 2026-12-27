import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RadioGroup } from "@/components/ui";

afterEach(cleanup);

const options = [
  { value: "idea", label: "An idea" },
  { value: "bug", label: "Something is broken", hint: "Say what you did." },
  { value: "other", label: "Something else", disabled: true },
] as const;

const radio = (name: string) => screen.getByRole("radio", { name: new RegExp(name) });

describe("RadioGroup", () => {
  it("is a named group with one choice per option", () => {
    render(<RadioGroup label="What is it about?" options={options} defaultValue="idea" hint="Choose one." />);
    const group = screen.getByRole("radiogroup", { name: "What is it about?" });
    expect(group).toHaveAccessibleDescription("Choose one.");
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(radio("An idea")).toBeChecked();
    expect(radio("Something is broken")).toHaveAccessibleDescription("Say what you did.");
    expect(radio("Something else")).toBeDisabled();
  });

  it("reports the choice by mouse and by arrow key", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<RadioGroup label="About" options={options} defaultValue="idea" onValueChange={onValueChange} />);
    await user.tab();
    expect(radio("An idea")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(radio("Something is broken")).toBeChecked();
    await user.click(screen.getByText("An idea"));
    expect(onValueChange.mock.calls).toEqual([["bug"], ["idea"]]);
  });

  it("follows its owner when controlled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<RadioGroup label="About" options={options} value="idea" onValueChange={onValueChange} />);
    await user.click(radio("Something is broken"));
    expect(onValueChange).toHaveBeenCalledWith("bug");
    expect(radio("An idea")).toBeChecked();
  });

  it("shows an error for the whole group", () => {
    render(<RadioGroup label="About" options={options} hint="Choose one." error="Choose what it is about." />);
    const group = screen.getByRole("radiogroup", { name: "About" });
    expect(group).toBeInvalid();
    expect(group).toHaveAccessibleDescription("Choose what it is about.");
  });

  it("keeps two groups on one page apart", async () => {
    const user = userEvent.setup();
    render(
      <>
        <RadioGroup label="First" options={[{ value: "a", label: "First a" }]} />
        <RadioGroup label="Second" options={[{ value: "a", label: "Second a" }]} />
      </>,
    );
    await user.click(radio("First a"));
    await user.click(radio("Second a"));
    expect(radio("First a")).toBeChecked();
    expect(radio("Second a")).toBeChecked();
  });
});
