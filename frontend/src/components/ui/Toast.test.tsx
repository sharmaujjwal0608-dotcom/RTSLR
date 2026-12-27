import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster, dismissToast, showToast } from "@/components/ui";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  act(() => dismissToast());
  cleanup();
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("Toast", () => {
  it("has one polite live region that is there before any message", () => {
    render(<Toaster closeLabel="Close" />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toBeEmptyDOMElement();
    act(() => void showToast({ message: "Copied" }));
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(region).toHaveTextContent("Copied");
  });

  it("goes away by itself, later when it carries an action", () => {
    render(<Toaster closeLabel="Close" />);
    act(() => {
      showToast({ message: "Copied" });
      showToast({ message: "Session deleted", action: { label: "Undo", onAction: () => {} } });
    });
    wait(6_100);
    expect(screen.queryByText("Copied")).toBeNull();
    expect(screen.getByText("Session deleted")).toBeInTheDocument();
    wait(4_000);
    expect(screen.queryByText("Session deleted")).toBeNull();
  });

  it("runs its action once and closes", () => {
    const onAction = vi.fn();
    render(<Toaster closeLabel="Close" />);
    act(() => void showToast({ message: "Session deleted", action: { label: "Undo", onAction } }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Session deleted")).toBeNull();
  });

  it("waits while the pointer is on it", () => {
    render(<Toaster closeLabel="Close" />);
    act(() => void showToast({ message: "Copied" }));
    fireEvent.pointerOver(screen.getByText("Copied"));
    wait(20_000);
    expect(screen.getByText("Copied")).toBeInTheDocument();
    fireEvent.pointerOut(screen.getByText("Copied"), { relatedTarget: document.body });
    wait(6_100);
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("waits while it has the keyboard focus, and gives the focus back", () => {
    render(
      <>
        <button type="button">Before</button>
        <Toaster closeLabel="Close" />
      </>,
    );
    act(() => void showToast({ message: "Copied" }));
    const before = screen.getByRole("button", { name: "Before" });
    act(() => before.focus());
    act(() => screen.getByRole("button", { name: "Close" }).focus());
    wait(20_000);
    expect(screen.getByText("Copied")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Copied")).toBeNull();
    expect(before).toHaveFocus();
  });

  it("shows the same message again as a new one and never more than three", () => {
    render(<Toaster closeLabel="Close" />);
    act(() => {
      for (let i = 0; i < 5; i++) showToast({ message: "Copied" });
    });
    expect(screen.getAllByText("Copied")).toHaveLength(3);
  });

  it("can be taken away by its id", () => {
    render(<Toaster closeLabel="Close" />);
    let id = 0;
    act(() => {
      id = showToast({ message: "Saving" });
    });
    act(() => dismissToast(id));
    expect(screen.queryByText("Saving")).toBeNull();
  });
});
