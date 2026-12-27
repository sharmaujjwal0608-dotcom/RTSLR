import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Textarea } from "@/components/ui";

afterEach(cleanup);

describe("Textarea", () => {
  it("is a labelled field of several lines that reads its hint", async () => {
    const user = userEvent.setup();
    render(<Textarea label="Message" hint="Up to 2000 characters." rows={6} />);
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
    expect(field.rows).toBe(6);
    expect(field).toHaveAccessibleDescription("Up to 2000 characters.");
    await user.type(field, "one{Enter}two");
    expect(field.value).toBe("one\ntwo");
  });

  it("shows the error in place of the hint", () => {
    render(<Textarea label="Message" hint="Up to 2000 characters." error="Write a message first." />);
    const field = screen.getByRole("textbox", { name: "Message" });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription("Write a message first.");
    expect(screen.queryByText("Up to 2000 characters.")).toBeNull();
  });

  it("cannot be used when disabled", () => {
    render(<Textarea label="Message" disabled />);
    expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
  });
});
