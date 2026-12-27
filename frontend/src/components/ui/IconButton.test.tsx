import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "@/components/ui";

afterEach(cleanup);

const icon = <svg data-testid="icon" />;

describe("IconButton", () => {
  it("is named by its label and hides the icon", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconButton label="Close" onClick={onClick}>
        {icon}
      </IconButton>,
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("icon").closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("is at least 44 px on touch in both sizes", () => {
    render(
      <>
        <IconButton label="Small" size="sm">
          {icon}
        </IconButton>
        <IconButton label="Medium">{icon}</IconButton>
      </>,
    );
    expect(screen.getByRole("button", { name: "Small" })).toHaveClass("pointer-coarse:size-11");
    expect(screen.getByRole("button", { name: "Medium" })).toHaveClass("size-11");
  });

  it("is a link when it has an address", () => {
    render(
      <IconButton label="Settings" href="/studio">
        {icon}
      </IconButton>,
    );
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/studio");
  });

  it("reports on and off, and has no pressed state otherwise", () => {
    const { rerender } = render(
      <IconButton label="Mirror" pressed>
        {icon}
      </IconButton>,
    );
    expect(screen.getByRole("button", { name: "Mirror", pressed: true })).toBeInTheDocument();
    rerender(<IconButton label="Mirror">{icon}</IconButton>);
    expect(screen.getByRole("button", { name: "Mirror" })).not.toHaveAttribute("aria-pressed");
  });

  it("keeps focus and ignores presses while loading", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <IconButton label="Refresh" loading onClick={onClick}>
        {icon}
      </IconButton>,
    );
    await user.tab();
    expect(screen.getByRole("button", { name: "Refresh" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });

  it("can show its label on focus without saying it twice", async () => {
    const user = userEvent.setup();
    render(
      <IconButton label="Close" tooltip>
        {icon}
      </IconButton>,
    );
    expect(screen.getByText("Close")).not.toBeVisible();
    await user.tab();
    expect(screen.getByText("Close")).toBeVisible();
    expect(screen.getByRole("button", { name: "Close" })).not.toHaveAttribute("aria-describedby");
  });
});
