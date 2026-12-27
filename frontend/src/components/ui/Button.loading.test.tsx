import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui";

afterEach(cleanup);

describe("Button while loading", () => {
  it("says it is busy and keeps its name", () => {
    render(<Button loading>Send</Button>);
    const button = screen.getByRole("button", { name: "Send" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
  });

  it("can be named for the wait", () => {
    render(
      <Button loading loadingLabel="Sending">
        Send
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Sending" })).toHaveTextContent("Send");
  });

  it("keeps the label in the layout, so the width stays the same", () => {
    const { rerender } = render(<Button>Send feedback</Button>);
    const label = screen.getByText("Send feedback");
    rerender(<Button loading>Send feedback</Button>);
    expect(screen.getByText("Send feedback")).toBe(label);
  });

  it("keeps the focus when loading starts, even if it is also disabled", () => {
    const { rerender } = render(<Button>Send</Button>);
    const button = screen.getByRole("button", { name: "Send" });
    button.focus();
    rerender(
      <Button loading disabled>
        Send
      </Button>,
    );
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute("disabled");
  });

  it("ignores a second press by mouse and keyboard", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Send
      </Button>,
    );
    fireEvent.click(screen.getByRole("button"));
    screen.getByRole("button").focus();
    await user.keyboard("{Enter} ");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("does not send its form again, also not with Enter in a field", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const form = (loading: boolean) => (
      <form onSubmit={onSubmit}>
        <input aria-label="Message" />
        <Button type="submit" loading={loading}>
          Send
        </Button>
      </form>
    );
    const { rerender } = render(form(false));
    await user.type(screen.getByRole("textbox"), "hello{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    rerender(form(true));
    await user.type(screen.getByRole("textbox"), "{Enter}");
    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
