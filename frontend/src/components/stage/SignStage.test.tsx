import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignStage, type SignStageProps } from "./SignStage";

const text: SignStageProps["text"] = {
  figure: "Drawing of the ISL letter {letter}",
  inputLabel: "Spell a word",
  inputHint: "Letters A to Z.",
  skipped: "Numbers and other characters are left out.",
  play: "Show it",
  stop: "Stop",
  source: "Drawn from photos in the ISLAN dataset.",
  credits: "Who made the datasets",
};

let reduce = false;
beforeEach(() => {
  reduce = false;
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduce && query.includes("reduce"), addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const letter = () => screen.getByRole("img").getAttribute("aria-label")?.slice(-1);
const written = (root: HTMLElement) => [...root.querySelectorAll(".sign-stage-text [data-written]")].map((e) => e.textContent).join("");
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("SignStage", () => {
  it("shows the first letter, the whole word and the source without scripts", () => {
    const html = renderToString(<SignStage word="HI" text={text} />);
    expect(html).toContain("Drawing of the ISL letter H");
    expect(html).toContain(text.source);
    expect(html.match(/data-written/g)).toHaveLength(2);
  });

  it("plays the word once, letter by letter, then rests on the finished word", () => {
    const { container } = render(<SignStage word="HI" text={text} />);
    pass(1);
    pass(550);
    expect(written(container)).toBe("");
    pass(950);
    expect(written(container)).toBe("H");
    pass(300);
    expect(letter()).toBe("I");
    pass(1500);
    expect(written(container)).toBe("HI");
    pass(20_000);
    expect(letter()).toBe("I");
    expect(screen.getByRole("button", { name: "Show it" })).toBeTruthy();
  });

  it("does not play by itself with reduced motion, but shows a letter at once when asked", () => {
    reduce = true;
    const { container } = render(<SignStage word="HI" text={text} />);
    pass(5000);
    expect(letter()).toBe("H");
    expect(written(container)).toBe("HI");
    fireEvent.change(screen.getByLabelText("Spell a word"), { target: { value: "HIC" } });
    pass(20);
    expect(letter()).toBe("C");
    expect(container.querySelector("[data-side='0']")?.getAttribute("opacity")).toBe("0");
  });

  it("follows typing, ignores what is not a letter, and can be stopped", () => {
    const { container } = render(<SignStage word="HI" text={text} />);
    const field = screen.getByLabelText("Spell a word");
    fireEvent.change(field, { target: { value: "Ma 7" } });
    expect(letter()).toBe("A");
    expect(written(container)).toBe("MA");
    fireEvent.click(screen.getByRole("button", { name: "Show it" }));
    pass(100);
    expect(letter()).toBe("M");
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(written(container)).toBe("MA");
    fireEvent.change(field, { target: { value: "7" } });
    expect((screen.getByRole("button", { name: "Show it" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("reads é as E and says so when digits or other characters are left out", () => {
    const { container } = render(<SignStage word="HI" text={text} />);
    const input = screen.getByRole("textbox", { name: "Spell a word" });
    expect(screen.getByText(text.inputHint)).toBeTruthy();
    fireEvent.change(input, { target: { value: "Zoé" } });
    expect(written(container)).toBe("ZOE");
    expect(screen.queryByText(text.skipped)).toBeNull();
    fireEvent.change(input, { target: { value: "Zoé 12!" } });
    expect(written(container)).toBe("ZOE");
    expect(screen.getByText(text.skipped)).toBeTruthy();
    expect(input.getAttribute("aria-describedby")).toBe(screen.getByText(text.skipped).id);
  });
});
