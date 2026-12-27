import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Notice, Tabs } from "@/components/ui";

/**
 * Where a notice appears (package P-03). A notice used to be moved to the end
 * of the page whenever its tone was "warning", so a consent box left its
 * button and a warning in a closed tab showed anyway. Every case is rendered
 * the way app/layout.tsx places each page: with nothing around it.
 */

afterEach(cleanup);

/** Renders on the server, then hydrates, and returns the HTML before and after. */
function hydrated(page: ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  container.innerHTML = renderToString(page);
  const server = container.innerHTML;
  render(page, { container, hydrate: true });
  return { server, client: container.innerHTML, container };
}

describe("Notice placement", () => {
  it("keeps a warning with a button beside the control it belongs to", () => {
    render(
      <>
        <section aria-label="Speech">
          <button type="button">Speak</button>
          <Notice tone="warning" compact title="This voice works online" actions={<button type="button">Continue</button>}>
            The text may be sent to a speech service.
          </Notice>
        </section>
        <section aria-label="History" />
      </>,
    );
    const speech = screen.getByRole("region", { name: "Speech" });
    const notice = within(speech).getByRole("note");
    expect(within(notice).getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(notice.parentElement).toBe(speech);
  });

  it("keeps a warning inside a hidden tab panel hidden until its tab is opened", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Tabs
          label="Practice"
          items={[
            { id: "quiz", label: "Meaning quiz", content: <p>Pick the meaning</p> },
            { id: "camera", label: "Camera", content: <Notice tone="warning" title="Camera practice">No model checks your signs.</Notice> },
          ]}
        />
      </>,
    );
    const body = screen.getByText("No model checks your signs.");
    const panel = body.closest('[role="tabpanel"]');
    expect(panel).not.toBeNull();
    expect(panel?.hasAttribute("hidden")).toBe(true);
    expect(screen.queryByRole("note")).toBeNull();

    await user.click(screen.getByRole("tab", { name: "Camera" }));
    expect(panel?.hasAttribute("hidden")).toBe(false);
    expect(within(screen.getByRole("tabpanel")).getByRole("note")).toBeTruthy();
  });

  it("does not move a warning after hydration", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { server, client } = hydrated(
      <>
        <section aria-label="Learn">
          <Notice tone="warning" title="No sign demonstrations yet">Text only for now.</Notice>
          <p>Lessons</p>
        </section>
      </>,
    );
    expect(client).toBe(server);
    expect(errors).not.toHaveBeenCalled();
    expect(screen.getByRole("note").nextElementSibling?.textContent).toBe("Lessons");
  });

  it("lays out a page-end note in the page column, where it is written, on the server and after hydration", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { server, client, container } = hydrated(
      <>
        <section aria-label="Product" />
        <Notice tone="warning" placement="page-end">No validated ISL model</Notice>
      </>,
    );
    expect(client).toBe(server);
    expect(errors).not.toHaveBeenCalled();

    const column = screen.getByRole("note").parentElement;
    expect(column?.className).toContain("max-w-page");
    expect(column?.className).toContain("px-gutter");
    expect(container.lastElementChild).toBe(column);
    expect(column?.previousElementSibling).toBe(screen.getByRole("region", { name: "Product" }));
  });

  it("adds no wrapper when the placement is left out", () => {
    render(
      <div data-testid="card">
        <Notice tone="info">Saved on this device.</Notice>
      </div>,
    );
    expect(screen.getByRole("note").parentElement).toBe(screen.getByTestId("card"));
  });
});
