import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Button, IconButton, Input, Select } from "@/components/ui";
import { controlHeight } from "./controlStyles";

afterEach(cleanup);

it("gives text fields and medium buttons the same height", () => {
  render(
    <>
      <Input label="Message" />
      <Select label="Language" options={[{ value: "en", label: "English" }]} />
      <Button>Send</Button>
      <IconButton label="Copy">
        <svg />
      </IconButton>
    </>,
  );
  for (const control of [
    screen.getByRole("textbox"),
    screen.getByRole("combobox"),
    screen.getByRole("button", { name: "Send" }),
    screen.getByRole("button", { name: "Copy" }),
  ]) {
    expect(control).toHaveClass(controlHeight);
  }
});
