import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadResearchData } from "@/content/research";
import { DatasetExplorer } from "./DatasetExplorer";
import { Overview } from "./Overview";
import { References } from "./References";
import { ResearchContents } from "./ResearchContents";

const data = loadResearchData();
const firstReference = data.references[0];
const lastDataset = data.datasets[data.datasets.length - 1];

function Page() {
  return (
    <>
      <ResearchContents
        datasets={data.datasets}
        experiments={data.experiments}
        references={data.references}
        roadmap={data.roadmap}
      />
      <Overview />
      <DatasetExplorer datasets={data.datasets} />
      <References references={data.references} />
    </>
  );
}

function sectionDetails(id: string): HTMLDetailsElement {
  const details = document.getElementById(id)?.querySelector(":scope > details");
  if (!(details instanceof HTMLDetailsElement)) throw new Error(`No details in #${id}`);
  return details;
}

const scrollIntoView = vi.fn();

beforeEach(() => {
  scrollIntoView.mockClear();
  // jsdom has no layout, so it has no scrollIntoView.
  Element.prototype.scrollIntoView = scrollIntoView;
  window.history.replaceState(null, "", "/research");
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("R&D sections and links to a place", () => {
  it("opens only the first section when the address names no place", () => {
    render(<Page />);
    expect(sectionDetails("overview").open).toBe(true);
    expect(sectionDetails("datasets").open).toBe(false);
    expect(sectionDetails("references").open).toBe(false);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("gives each section one level-2 heading inside its summary", () => {
    render(<Page />);
    const heading = screen.getByRole("heading", { level: 2, name: "References" });
    expect(heading.closest("summary")).not.toBeNull();
    expect(document.getElementById("references")?.getAttribute("aria-labelledby")).toBe(heading.id);
  });

  it("opens the section named in the address on load, as after a reload", () => {
    window.history.replaceState(null, "", "/research#references");
    render(<Page />);
    expect(sectionDetails("references").open).toBe(true);
    expect(sectionDetails("datasets").open).toBe(false);
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById("references"));
  });

  it("opens the section around a record named in the address and scrolls to the record", () => {
    window.history.replaceState(null, "", `/research#${firstReference.id}`);
    render(<Page />);
    expect(sectionDetails("references").open).toBe(true);
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById(firstReference.id));
  });

  it("opens the place and moves focus to it when the address changes", () => {
    render(<Page />);
    expect(sectionDetails("references").open).toBe(false);
    act(() => {
      window.history.replaceState(null, "", `/research#${firstReference.id}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    const target = document.getElementById(firstReference.id);
    expect(sectionDetails("references").open).toBe(true);
    expect(scrollIntoView.mock.contexts[0]).toBe(target);
    expect(document.activeElement).toBe(target);
  });

  it("opens a place again when its link is followed while it is already in the address", () => {
    window.history.replaceState(null, "", "/research#references");
    render(<Page />);
    sectionDetails("references").open = false;
    fireEvent.click(screen.getByRole("link", { name: "References" }));
    expect(sectionDetails("references").open).toBe(true);
  });

  it("leaves places outside the sections to the browser", () => {
    window.history.replaceState(null, "", "/research#main");
    render(
      <>
        <div id="main" />
        <Page />
      </>,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(sectionDetails("references").open).toBe(false);
  });

  it("puts a section in the address when a person opens it, and takes it out when they close it", () => {
    render(<Page />);
    const summary = sectionDetails("references").querySelector("summary");
    if (!summary) throw new Error("No summary");
    fireEvent.click(summary);
    expect(window.location.hash).toBe("#references");
    sectionDetails("references").open = true; // in case jsdom did not toggle it on that click
    fireEvent.click(summary);
    expect(window.location.hash).toBe("");
  });

  it("puts a dataset back in the list when a link asks for one the filters hide", () => {
    vi.useFakeTimers();
    try {
      render(<Page />);
      fireEvent.change(screen.getByLabelText("Search"), { target: { value: "zzzz-no-such-dataset" } });
      expect(document.getElementById(lastDataset.id)).toBeNull();
      act(() => {
        window.history.replaceState(null, "", `/research#${lastDataset.id}`);
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      });
      act(() => {
        vi.runAllTimers();
      });
      const target = document.getElementById(lastDataset.id);
      expect(target).not.toBeNull();
      expect(sectionDetails("datasets").open).toBe(true);
      expect(scrollIntoView.mock.contexts.at(-1)).toBe(target);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens every section for printing and closes them again afterwards", () => {
    render(<Page />);
    act(() => {
      window.dispatchEvent(new Event("beforeprint"));
    });
    expect(sectionDetails("datasets").open).toBe(true);
    expect(sectionDetails("references").open).toBe(true);
    // The details kept behind a second step inside each record are printed too.
    const inner = Array.from(document.querySelectorAll<HTMLDetailsElement>("#datasets article details"));
    expect(inner.length).toBe(data.datasets.length);
    expect(inner.every((details) => details.open)).toBe(true);
    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    expect(inner.some((details) => details.open)).toBe(false);
    expect(sectionDetails("overview").open).toBe(true);
    expect(sectionDetails("datasets").open).toBe(false);
    expect(sectionDetails("references").open).toBe(false);
  });
});
