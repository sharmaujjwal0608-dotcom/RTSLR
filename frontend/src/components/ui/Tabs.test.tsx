import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Tabs, type TabItem } from "@/components/ui";

/**
 * Behaviour of the tabs that a redesign must keep (package P-06): the keyboard
 * pattern, the links between tabs and panels, and panels that stay mounted so
 * the Studio's transcript and recording state survive a tab change.
 */

afterEach(cleanup);

const items: TabItem[] = [
  { id: "one", label: "One", content: <p>First panel</p> },
  { id: "two", label: "Two", content: <input aria-label="Note" /> },
  { id: "three", label: "Three", content: <p>Third panel</p> },
];

const tab = (name: string) => screen.getByRole("tab", { name });
const selectedTab = () => screen.getByRole("tab", { selected: true });

describe("Tabs", () => {
  it("is a named tab list that opens on the first tab", () => {
    render(<Tabs items={items} label="Studio panels" />);
    expect(screen.getByRole("tablist", { name: "Studio panels" })).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(selectedTab()).toBe(tab("One"));
  });

  it("opens on the tab named by defaultValue", () => {
    render(<Tabs items={items} label="Studio panels" defaultValue="three" />);
    expect(selectedTab()).toBe(tab("Three"));
  });

  it("opens on the first tab when the requested one does not exist", () => {
    render(<Tabs items={items} label="Studio panels" defaultValue="nine" />);
    expect(selectedTab()).toBe(tab("One"));
  });

  it("links every tab to its panel and every panel back to its tab", () => {
    render(<Tabs items={items} label="Studio panels" />);
    const panels = screen.getAllByRole("tabpanel", { hidden: true });
    expect(panels).toHaveLength(3);
    for (const one of screen.getAllByRole("tab")) {
      const panel = document.getElementById(one.getAttribute("aria-controls") ?? "");
      expect(panels).toContain(panel);
      expect(panel?.getAttribute("aria-labelledby")).toBe(one.id);
    }
  });

  it("shows one panel and keeps the others in the page, hidden", () => {
    render(<Tabs items={items} label="Studio panels" />);
    const shown = screen.getAllByRole("tabpanel");
    expect(shown).toHaveLength(1);
    expect(shown[0].textContent).toBe("First panel");
    expect(screen.getByText("Third panel").closest("[hidden]")).not.toBeNull();
    expect(screen.queryByRole("textbox", { name: "Note" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "Note", hidden: true })).toBeTruthy();
  });

  it("selects a tab on click", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Studio panels" />);
    await user.click(tab("Two"));
    expect(selectedTab()).toBe(tab("Two"));
    expect(screen.getByRole("tabpanel").contains(screen.getByRole("textbox", { name: "Note" }))).toBe(true);
  });

  it("keeps what was typed in a panel while another tab is open", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Studio panels" defaultValue="two" />);
    await user.type(screen.getByRole("textbox", { name: "Note" }), "hello");
    await user.click(tab("Three"));
    await user.click(tab("Two"));
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Note" }).value).toBe("hello");
  });

  it("lets Tab reach only the selected tab, then the open panel", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Studio panels" defaultValue="two" />);
    expect(screen.getAllByRole("tab").map((one) => one.tabIndex)).toEqual([-1, 0, -1]);
    await user.tab();
    expect(document.activeElement).toBe(tab("Two"));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("tabpanel"));
  });

  it("moves, selects and focuses with the Right and Left arrow keys, wrapping at the ends", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Studio panels" />);
    await user.tab();

    await user.keyboard("{ArrowRight}");
    expect(selectedTab()).toBe(tab("Two"));
    expect(document.activeElement).toBe(tab("Two"));

    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(selectedTab()).toBe(tab("One"));
    expect(document.activeElement).toBe(tab("One"));

    await user.keyboard("{ArrowLeft}");
    expect(selectedTab()).toBe(tab("Three"));
    expect(document.activeElement).toBe(tab("Three"));
  });

  it("jumps to the first and last tab with Home and End", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Studio panels" defaultValue="two" />);
    await user.tab();

    await user.keyboard("{End}");
    expect(selectedTab()).toBe(tab("Three"));
    expect(document.activeElement).toBe(tab("Three"));

    await user.keyboard("{Home}");
    expect(selectedTab()).toBe(tab("One"));
    expect(document.activeElement).toBe(tab("One"));
  });

  it("leaves the selection alone for other keys", async () => {
    const user = userEvent.setup();
    render(<Tabs items={items} label="Studio panels" defaultValue="two" />);
    await user.tab();
    await user.keyboard("{ArrowDown}{ArrowUp}a");
    expect(selectedTab()).toBe(tab("Two"));
  });

  it("skips a disabled tab with the keyboard and the mouse", async () => {
    const user = userEvent.setup();
    const withDisabled = items.map((item) => (item.id === "two" ? { ...item, disabled: true } : item));
    render(<Tabs items={withDisabled} label="Studio panels" />);
    expect(tab("Two")).toHaveProperty("disabled", true);

    await user.click(tab("Two"));
    expect(selectedTab()).toBe(tab("One"));

    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(selectedTab()).toBe(tab("Three"));
    await user.keyboard("{Home}");
    expect(selectedTab()).toBe(tab("One"));
  });

  it("opens on the first tab that is not disabled", () => {
    const firstDisabled = items.map((item) => (item.id === "one" ? { ...item, disabled: true } : item));
    render(<Tabs items={firstDisabled} label="Studio panels" />);
    expect(selectedTab()).toBe(tab("Two"));
  });

  it("reports each change through onValueChange", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Tabs items={items} label="Studio panels" onValueChange={onValueChange} />);
    await user.click(tab("Three"));
    await user.keyboard("{ArrowLeft}");
    expect(onValueChange.mock.calls).toEqual([["three"], ["two"]]);
  });

  it("when controlled, shows the tab its owner names and only asks for a change", async () => {
    const user = userEvent.setup();
    const asked = vi.fn();
    function Owner() {
      const [value, setValue] = useState("one");
      return (
        <>
          <button type="button" onClick={() => setValue("three")}>
            Go to three
          </button>
          <Tabs items={items} label="Studio panels" value={value} onValueChange={asked} />
        </>
      );
    }
    render(<Owner />);

    await user.click(tab("Two"));
    expect(asked).toHaveBeenCalledWith("two");
    expect(selectedTab()).toBe(tab("One"));

    await user.click(screen.getByRole("button", { name: "Go to three" }));
    expect(selectedTab()).toBe(tab("Three"));
  });
});
