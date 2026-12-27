import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog, Toaster, dismissToast, showToast } from "@/components/ui";

/**
 * jsdom has the dialog element but not its methods. These stand-ins do what
 * the tests need. Keeping the focus inside and making the page inert is the
 * browser's own work and has to be checked in a real browser.
 */
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(cleanup);

function Page(props: Partial<ComponentProps<typeof Dialog>> & { asked?: () => void }) {
  const { asked, ...rest } = props;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog
        open={open}
        onClose={() => {
          asked?.();
          setOpen(false);
        }}
        title="Delete my data"
        description="This removes everything RTSLR saved in this browser."
        closeLabel="Close"
        {...rest}
      >
        <input aria-label="Reason" />
      </Dialog>
    </>
  );
}

const openIt = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Open" }));
  return user;
};

/** What the browser sends when Escape is pressed in a modal dialog. */
const pressEscape = () => fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));

describe("Dialog", () => {
  it("is closed at first, then opens with a name, a description and focus on its title", async () => {
    render(<Page />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await openIt();
    const dialog = screen.getByRole("dialog", { name: "Delete my data" });
    expect(dialog).toHaveAccessibleDescription("This removes everything RTSLR saved in this browser.");
    expect(screen.getByRole("heading", { name: "Delete my data" })).toHaveFocus();
  });

  it("gives focus back to what opened it", async () => {
    render(<Page />);
    const user = await openIt();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("closes once on Escape", async () => {
    const asked = vi.fn();
    render(<Page asked={asked} />);
    await openIt();
    pressEscape();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("follows a browser that closes it without asking", async () => {
    const asked = vi.fn();
    render(<Page asked={asked} />);
    await openIt();
    const dialog = screen.getByRole<HTMLDialogElement>("dialog");
    dialog.removeAttribute("open");
    fireEvent(dialog, new Event("close"));
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("ignores a press outside unless that is allowed", async () => {
    const { rerender } = render(<Page />);
    const user = await openIt();
    await user.click(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    rerender(<Page dismissOnOutsidePress />);
    await user.click(screen.getByRole("textbox", { name: "Reason" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("dialog"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not close when a drag that began inside ends outside", async () => {
    render(<Page dismissOnOutsidePress />);
    await openIt();
    fireEvent.pointerDown(screen.getByRole("textbox", { name: "Reason" }));
    fireEvent.click(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("stays open while locked", async () => {
    render(<Page locked dismissOnOutsidePress />);
    const user = await openIt();
    pressEscape();
    await user.click(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  });

  it("can start somewhere else and return somewhere else", async () => {
    function Custom() {
      const first = useRef<HTMLInputElement>(null);
      const back = useRef<HTMLHeadingElement>(null);
      const [open, setOpen] = useState(false);
      return (
        <>
          <h1 ref={back} tabIndex={-1}>
            List
          </h1>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <Dialog open={open} onClose={() => setOpen(false)} title="Rename" initialFocusRef={first} returnFocusRef={back}>
            <input ref={first} aria-label="Name" />
          </Dialog>
        </>
      );
    }
    render(<Custom />);
    await openIt();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    pressEscape();
    expect(screen.getByRole("heading", { name: "List" })).toHaveFocus();
  });

  it("stops the page scrolling until the last open dialog is closed, in any order", () => {
    const root = document.documentElement;
    root.style.overflow = "clip";
    const pair = (a: boolean, b: boolean) => (
      <>
        <Dialog open={a} onClose={() => {}} title="First" />
        <Dialog open={b} onClose={() => {}} title="Second" />
      </>
    );
    const { rerender, unmount } = render(pair(true, false));
    expect(root.style.overflow).toBe("hidden");
    rerender(pair(true, true));
    rerender(pair(false, true));
    expect(root.style.overflow).toBe("hidden");
    rerender(pair(true, false)); // one closes as the other opens
    expect(root.style.overflow).toBe("hidden");
    rerender(pair(false, false));
    expect(root.style.overflow).toBe("clip");
    rerender(pair(true, false));
    unmount();
    expect(root.style.overflow).toBe("clip");
    root.style.overflow = "";
  });

  it("holds the toasts while it is open, with one live region and a working action", () => {
    const onAction = vi.fn();
    const page = (a: boolean, b: boolean) => (
      <>
        <Dialog open={a} onClose={() => {}} title="First" />
        <Dialog open={b} onClose={() => {}} title="Second" />
        <Toaster closeLabel="Close" />
      </>
    );
    const { rerender } = render(page(true, false));
    act(() => void showToast({ message: "Saved", action: { label: "Undo", onAction } }));
    expect(screen.getByRole("dialog", { name: "First" })).toContainElement(screen.getByText("Saved"));
    rerender(page(true, true));
    expect(screen.getByRole("dialog", { name: "Second" })).toContainElement(screen.getByText("Saved"));
    expect(screen.getAllByRole("status")).toHaveLength(1);
    rerender(page(false, false));
    expect(screen.getByText("Saved").closest("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    act(() => dismissToast());
  });
});
