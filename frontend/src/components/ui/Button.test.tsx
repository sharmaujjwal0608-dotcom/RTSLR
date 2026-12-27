import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui";

/** Behaviour of the one button that a redesign must keep (package P-06). */

afterEach(cleanup);

const Mark = () => (
  <svg>
    <title>decorative mark</title>
  </svg>
);

describe("Button as a button", () => {
  it("runs its action on click and from the keyboard", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Start camera</Button>);

    await user.click(screen.getByRole("button", { name: "Start camera" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it("does not send a form unless it is made a submit button", () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Plain</Button>
        <Button type="submit">Send</Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Plain" }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("does nothing and cannot be focused when disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Record
      </Button>,
    );
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Record" });
    expect(button.disabled).toBe(true);

    await user.click(button);
    await user.tab();
    expect(onClick).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(button);
  });

  it("is named by its text only: icons stay out of the name", () => {
    render(
      <Button leadingIcon={<Mark />} icon={<Mark />}>
        Open Studio
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Open Studio" })).toBeTruthy();
    const marks = screen.getAllByTitle("decorative mark");
    expect(marks).toHaveLength(2);
    for (const mark of marks) expect(mark.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("passes id and ARIA state through, as the menu button needs", () => {
    render(
      <Button id="menu-button" aria-expanded={false} aria-controls="menu-sheet">
        Menu
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Menu", expanded: false });
    expect(button.id).toBe("menu-button");
    expect(button.getAttribute("aria-controls")).toBe("menu-sheet");
  });
});

describe("Button while its action is running (loading)", () => {
  it("ignores presses, says it is busy and can still hold focus", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Send
      </Button>,
    );
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Send" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");

    await user.tab();
    expect(document.activeElement).toBe(button);
    await user.click(button);
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("does not send its form", () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading>
          Send
        </Button>
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("is named by its loading label when one is given", () => {
    render(
      <Button loading loadingLabel="Sending">
        Send
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Sending" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  });

  it("works again when the action has finished", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(
      <Button loading onClick={onClick}>
        Send
      </Button>,
    );
    rerender(<Button onClick={onClick}>Send</Button>);
    const button = screen.getByRole("button", { name: "Send" });
    expect(button.hasAttribute("aria-busy")).toBe(false);
    expect(button.hasAttribute("aria-disabled")).toBe(false);
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Button as a link", () => {
  it("is a link to its address, not a button", () => {
    render(<Button href="/studio">Open Studio</Button>);
    const link = screen.getByRole("link", { name: "Open Studio" });
    expect(link.getAttribute("href")).toBe("/studio");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("keeps the query of an address and still reports clicks", () => {
    const onClick = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <Button href="/studio?demo=simulator" onClick={onClick}>
        Try the simulator
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Try the simulator" });
    expect(link.getAttribute("href")).toBe("/studio?demo=simulator");
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
