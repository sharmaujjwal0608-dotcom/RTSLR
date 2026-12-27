import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmAction, type ConfirmActionProps } from "@/components/ui";

afterEach(cleanup);

function Delete(props: Partial<ConfirmActionProps>) {
  return (
    <ConfirmAction
      label="Delete session"
      title="Delete this session?"
      description="12 lines will be deleted from this browser. They cannot be brought back."
      confirmLabel="Yes, delete session"
      cancelLabel="Keep it"
      onConfirm={() => {}}
      {...props}
    />
  );
}

const opener = () => screen.getByRole("button", { name: "Delete session" });
const question = () => screen.queryByRole("group", { name: "Delete this session?" });

describe("ConfirmAction", () => {
  it("deletes nothing on the first press and says what will be deleted", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Delete onConfirm={onConfirm} />);
    await user.click(opener());
    expect(onConfirm).not.toHaveBeenCalled();
    expect(question()).toHaveAccessibleDescription(
      "12 lines will be deleted from this browser. They cannot be brought back.",
    );
    expect(question()).toHaveFocus();
  });

  it("is not confirmed by pressing Enter again", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Delete onConfirm={onConfirm} />);
    await user.tab();
    await user.keyboard("{Enter}{Enter}{Enter}");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(question()).not.toBeNull();
  });

  it("goes back to the button on cancel and on Escape", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Delete onConfirm={onConfirm} />);
    await user.click(opener());
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(question()).toBeNull();
    expect(opener()).toHaveFocus();

    await user.keyboard("{Enter}{Escape}");
    expect(question()).toBeNull();
    expect(opener()).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("keeps Escape from closing what is around it", async () => {
    const user = userEvent.setup();
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <Delete />
      </div>,
    );
    await user.click(opener());
    await user.keyboard("{Escape}");
    expect(outer).not.toHaveBeenCalled();
  });

  it("runs once on the second press and returns the focus", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Delete onConfirm={onConfirm} />);
    await user.click(opener());
    await user.click(screen.getByRole("button", { name: "Yes, delete session" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(question()).toBeNull();
    expect(opener()).toHaveFocus();
  });

  it("moves focus to a given place when the item disappears", async () => {
    const user = userEvent.setup();
    function List() {
      const heading = useRef<HTMLHeadingElement>(null);
      const [there, setThere] = useState(true);
      return (
        <>
          <h2 ref={heading} tabIndex={-1}>
            Sessions
          </h2>
          {there ? <Delete onConfirm={() => setThere(false)} focusAfterConfirm={heading} /> : null}
        </>
      );
    }
    render(<List />);
    await user.click(opener());
    await user.click(screen.getByRole("button", { name: "Yes, delete session" }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("heading", { name: "Sessions" })).toHaveFocus();
  });

  it("is busy while the work runs and cannot be started twice", async () => {
    const user = userEvent.setup();
    let finish = () => {};
    const onConfirm = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(<Delete onConfirm={onConfirm} />);
    await user.click(opener());
    const confirm = screen.getByRole("button", { name: "Yes, delete session" });
    await user.click(confirm);
    expect(confirm).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Keep it" })).toBeDisabled();
    await user.click(confirm);
    await user.keyboard("{Escape}");
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeNull();
    await act(async () => finish());
    expect(question()).toBeNull();
    expect(opener()).toHaveFocus();
  });

  it("says when the work failed and lets the person try again", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockRejectedValueOnce(new Error("blocked")).mockResolvedValueOnce(undefined);
    render(<Delete onConfirm={onConfirm} failedLabel="It could not be deleted. Try again." />);
    await user.click(opener());
    await user.click(screen.getByRole("button", { name: "Yes, delete session" }));
    expect(await screen.findByText("It could not be deleted. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("It could not be deleted.");
    await user.click(screen.getByRole("button", { name: "Yes, delete session" }));
    expect(question()).toBeNull();
  });
});
