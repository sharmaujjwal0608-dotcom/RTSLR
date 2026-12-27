import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, Tooltip } from "@/components/ui";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const show = () =>
  render(
    <Tooltip content="Saved only in this browser">
      <Button>Save</Button>
    </Tooltip>,
  );

const tip = () => screen.getByText("Saved only in this browser");

describe("Tooltip", () => {
  it("describes its control even while it is not shown", () => {
    show();
    expect(tip()).not.toBeVisible();
    expect(screen.getByRole("button", { name: "Save" })).toHaveAccessibleDescription("Saved only in this browser");
  });

  it("shows on keyboard focus, and hides on Escape and on leaving", async () => {
    const user = userEvent.setup();
    show();
    await user.tab();
    expect(screen.getByRole("tooltip")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(tip()).not.toBeVisible();
    expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
    await user.tab();
    await user.tab({ shift: true });
    expect(tip()).toBeVisible();
    await user.tab();
    expect(tip()).not.toBeVisible();
  });

  it("shows after a short hover, stays while the pointer is on it and hides after", () => {
    vi.useFakeTimers();
    show();
    const button = screen.getByRole("button", { name: "Save" });
    fireEvent.pointerOver(button, { pointerType: "mouse" });
    expect(tip()).not.toBeVisible();
    act(() => vi.advanceTimersByTime(400));
    expect(tip()).toBeVisible();
    fireEvent.pointerOut(button, { pointerType: "mouse", relatedTarget: tip() });
    fireEvent.pointerOver(tip(), { pointerType: "mouse", relatedTarget: button });
    expect(tip()).toBeVisible();
    fireEvent.pointerOut(tip(), { pointerType: "mouse", relatedTarget: document.body });
    expect(tip()).not.toBeVisible();
  });

  it("keeps a description the control already has", () => {
    render(
      <>
        <Tooltip content="Extra words">
          <Button aria-describedby="note">Save</Button>
        </Tooltip>
        <p id="note">Main words</p>
      </>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toHaveAccessibleDescription("Main words Extra words");
  });
});
