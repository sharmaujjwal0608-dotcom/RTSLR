import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Disclosure } from "@/components/ui";

afterEach(cleanup);

describe("Disclosure", () => {
  it("is a native details element that opens and closes from its summary", async () => {
    const user = userEvent.setup();
    render(
      <Disclosure summary="Is my video sent anywhere?" aside="Privacy">
        No. It stays in this browser.
      </Disclosure>,
    );
    const details = screen.getByText("No. It stays in this browser.").closest("details");
    expect(details?.open).toBe(false);
    await user.click(screen.getByText("Is my video sent anywhere?"));
    expect(details?.open).toBe(true);
    await user.click(screen.getByText("Is my video sent anywhere?"));
    expect(details?.open).toBe(false);
  });

  it("can start open and stays as the person left it when the page redraws", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Disclosure summary="Details" defaultOpen name="faq">
        One
      </Disclosure>,
    );
    const details = screen.getByText("Details").closest("details");
    expect(details?.open).toBe(true);
    expect(details).toHaveAttribute("name", "faq");
    await user.click(screen.getByText("Details"));
    rerender(
      <Disclosure summary="Details" defaultOpen name="faq">
        Two
      </Disclosure>,
    );
    expect(details?.open).toBe(false);
  });
});
