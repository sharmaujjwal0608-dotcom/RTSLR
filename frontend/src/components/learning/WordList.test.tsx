// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CATEGORIES, SIGNS } from "@/features/learning/content";
import { progressStore } from "@/features/learning/progressStore";
import { WORD_PAGE_SIZE, WordList } from "./WordList";

afterEach(() => {
  cleanup();
  progressStore.reset();
});

const LIST = CATEGORIES.map((category) => category.id).filter((id) => id !== "alphabet");
const rows = () => within(screen.getByRole("list")).getAllByRole("listitem");
const search = () => screen.getByRole("searchbox", { name: "Search the list" }) as HTMLInputElement;

describe("WordList", () => {
  it("shows the first page of numbers and words, each with both languages, its category and a saved mark", () => {
    render(<WordList categories={LIST} />);
    expect(rows()).toHaveLength(WORD_PAGE_SIZE);
    expect(screen.getByRole("status").textContent).toBe("24 of 78 shown");
    const hello = screen.getByRole("link", { name: /^Hello/ });
    expect(hello.getAttribute("href")).toBe("/learn/sign/isl-greetings-hello");
    expect(hello.textContent).toContain("नमस्ते");
    expect(hello.textContent).toContain("Greetings");
    expect(screen.getByRole("button", { name: "Save “Hello”" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText(/No demonstration yet|pending/i)).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByRole("link", { name: /^A$/ })).toBeNull();
  });

  it("searches in English and in Hindi and keeps the focus in the search field", () => {
    render(<WordList categories={LIST} />);
    search().focus();
    fireEvent.change(search(), { target: { value: "wat" } });
    expect(rows()).toHaveLength(1);
    expect(rows()[0].textContent).toContain("Water");
    expect(screen.getByRole("status").textContent).toBe("1 entry");
    expect(document.activeElement).toBe(search());

    fireEvent.change(search(), { target: { value: "पानी" } });
    expect(rows()[0].textContent).toContain("Water");
    expect(document.activeElement).toBe(search());
  });

  it("filters by category and counts the matches of the search in each", () => {
    render(<WordList categories={LIST} />);
    const category = screen.getByRole("combobox", { name: "Category" }) as HTMLSelectElement;
    expect(Array.from(category.options).map((option) => option.textContent)).toContain("Family (12)");
    fireEvent.change(category, { target: { value: "family" } });
    expect(rows()).toHaveLength(12);
    expect(rows().every((row) => row.textContent?.includes("Family"))).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("12 entries");

    fireEvent.change(search(), { target: { value: "mother" } });
    expect(rows().map((row) => row.querySelector("a span")?.textContent)).toEqual(["Mother", "Grandmother"]);
    expect(Array.from(category.options).map((option) => option.textContent)).toContain("All categories (2)");
  });

  it("says so when nothing matches, and clearing brings the list and the focus back", () => {
    render(<WordList categories={LIST} />);
    fireEvent.change(search(), { target: { value: "zzzz" } });
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByText("Nothing matches “zzzz”")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search().value).toBe("");
    expect(rows()).toHaveLength(WORD_PAGE_SIZE);
    expect(document.activeElement).toBe(search());
  });

  it("shows more rows on request and starts again from the first page when the search changes", () => {
    render(<WordList categories={LIST} />);
    fireEvent.click(screen.getByRole("button", { name: "Show 24 more" }));
    expect(rows()).toHaveLength(48);
    fireEvent.click(screen.getByRole("button", { name: "Show 24 more" }));
    fireEvent.click(screen.getByRole("button", { name: "Show 6 more" }));
    expect(rows()).toHaveLength(SIGNS.length - 26);
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).toBeNull();
    fireEvent.change(search(), { target: { value: "a" } });
    expect(rows().length).toBeLessThanOrEqual(WORD_PAGE_SIZE);
  });

  it("saves a word with its mark and can show only saved words", () => {
    render(<WordList categories={LIST} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Only saved/ }));
    expect(screen.getByText("Nothing saved here yet")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Show all words" }));

    fireEvent.click(screen.getByRole("button", { name: "Save “Hello”" }));
    expect(progressStore.getSnapshot().state.favourites).toEqual(["isl-greetings-hello"]);
    expect(screen.getByRole("button", { name: "Save “Hello”" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("checkbox", { name: /Only saved/ }));
    expect(rows()).toHaveLength(1);
  });

  it("moves the focus to the next word when a saved word is removed from the saved list, and to the count at the end", () => {
    progressStore.toggleFavourite("isl-greetings-hello");
    progressStore.toggleFavourite("isl-greetings-good-morning");
    progressStore.toggleFavourite("isl-greetings-thank-you");
    render(<WordList categories={LIST} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Only saved/ }));
    expect(rows()).toHaveLength(3);
    const words = () => rows().map((row) => row.querySelector("a span")?.textContent);
    const remove = (row: number) => {
      const mark = rows()[row].querySelector("button")!;
      mark.focus();
      fireEvent.click(mark);
    };

    const [, second, third] = words();
    remove(0);
    expect(words()).toEqual([second, third]);
    expect(document.activeElement).toBe(rows()[0].querySelector("a"));
    // The last row has no word after it: the one before it takes the focus.
    remove(1);
    expect(document.activeElement).toBe(rows()[0].querySelector("a"));
    remove(0);
    expect(screen.queryByRole("list")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("status"));
    expect(document.activeElement).not.toBe(document.body);
  });

  it("leaves the focus on the mark when the whole list is shown", () => {
    render(<WordList categories={LIST} />);
    const mark = screen.getByRole("button", { name: "Save “Hello”" });
    mark.focus();
    fireEvent.click(mark);
    expect(document.activeElement).toBe(mark);
  });

  it("can be a plain short list without search", () => {
    render(<WordList categories={["numbers"]} plain />);
    expect(rows()).toHaveLength(10);
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});
