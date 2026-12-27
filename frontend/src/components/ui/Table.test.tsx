import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Table, type TableColumn } from "@/components/ui";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Quiz = { at: string; score: number };

const columns: TableColumn<Quiz>[] = [
  { id: "date", header: "Date", cell: (quiz) => quiz.at, rowHeader: true },
  { id: "score", header: "Score", cell: (quiz) => quiz.score, align: "end", mono: true },
];
const rows: Quiz[] = [
  { at: "24 Dec", score: 7 },
  { at: "25 Dec", score: 9 },
];

const table = (props: Partial<Parameters<typeof Table<Quiz>>[0]> = {}) => (
  <Table caption="Quiz history" columns={columns} rows={rows} getRowKey={(quiz) => quiz.at} {...props} />
);

describe("Table", () => {
  it("has a caption, column headers and row headers", () => {
    render(table());
    const element = screen.getByRole("table", { name: "Quiz history" });
    expect(within(element).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Date", "Score"]);
    expect(within(element).getByRole("rowheader", { name: "24 Dec" })).toHaveAttribute("scope", "row");
    expect(within(element).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["7", "9"]);
  });

  it("keeps its name when the caption is not shown", () => {
    render(table({ hideCaption: true }));
    expect(screen.getByRole("table", { name: "Quiz history" })).toBeInTheDocument();
  });

  it("says so when there are no rows", () => {
    render(table({ rows: [], emptyText: "No quiz taken yet." }));
    expect(screen.getByRole("cell", { name: "No quiz taken yet." })).toHaveAttribute("colspan", "2");
  });

  it("sits in a named region that can be focused before it is measured", () => {
    render(table());
    expect(screen.getByRole("region", { name: "Quiz history" })).toHaveAttribute("tabindex", "0");
  });
});

describe("Table on a narrow screen", () => {
  /** jsdom has no layout: sizes are set by hand and the observer reports when told to. */
  function withLayout(content: number, box: number) {
    let report = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          report = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(table());
    const region = screen.getByRole("region", { name: "Quiz history" });
    Object.defineProperty(region, "scrollWidth", { value: content });
    Object.defineProperty(region, "clientWidth", { value: box });
    act(() => report());
    const edges = () => [...container.querySelectorAll("[data-edge]")].map((edge) => edge.getAttribute("data-edge"));
    const scrollTo = (left: number) => {
      region.scrollLeft = left;
      fireEvent.scroll(region);
    };
    return { region, edges, scrollTo };
  }

  it("marks each side where more is hidden", () => {
    const { region, edges, scrollTo } = withLayout(900, 350);
    expect(edges()).toEqual(["end"]);
    expect(region).toHaveAttribute("tabindex", "0");
    scrollTo(200);
    expect(edges()).toEqual(["start", "end"]);
    scrollTo(550);
    expect(edges()).toEqual(["start"]);
  });

  it("has no mark and is no stop for Tab when everything fits", () => {
    const { region, edges } = withLayout(350, 350);
    expect(edges()).toEqual([]);
    expect(region).not.toHaveAttribute("tabindex");
  });
});
