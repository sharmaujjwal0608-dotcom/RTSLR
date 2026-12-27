// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LESSONS } from "@/features/learning/content";
import { progressStore } from "@/features/learning/progressStore";
import { LearnOverview } from "./LearnOverview";

afterEach(() => {
  cleanup();
  progressStore.reset();
});

describe("/learn on a first visit", () => {
  it("opens on the three things that work, with one main action", () => {
    render(<LearnOverview />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["Learn ISL"]);
    const start = screen.getByRole("list", { name: "What you can do today" });
    expect(within(start).getAllByRole("heading").map((h) => h.textContent)).toEqual([
      "Practise letters in the Studio",
      "Meaning quiz",
      "Browse the word list",
    ]);
    expect(within(start).getByRole("link", { name: "Open Studio" }).getAttribute("href")).toBe("/studio");
    expect(within(start).getByRole("link", { name: "Start a quiz" }).getAttribute("href")).toBe("/learn/practice");
    expect(within(start).getByRole("link", { name: "Go to the list" }).getAttribute("href")).toBe("/learn#words");
    expect(document.getElementById("words")).not.toBeNull();
  });

  it("says once that there are no pictures or videos of words, with the dictionary link", () => {
    render(<LearnOverview />);
    expect(screen.getAllByText(/no pictures or videos of word signs here yet/)).toHaveLength(1);
    expect(screen.getByRole("link", { name: /ISLRTC website/ }).getAttribute("href")).toBe("https://islrtc.nic.in/");
  });

  it("shows no progress at all: no heading, no zeros", () => {
    render(<LearnOverview />);
    expect(screen.queryByRole("heading", { name: "Where you are" })).toBeNull();
    expect(screen.queryByText(/So far/)).toBeNull();
    expect(screen.queryByText(/\b0 (signs|quizzes|lessons|words|of)\b/)).toBeNull();
  });

  it("draws all 26 letters with the source line", () => {
    render(<LearnOverview />);
    const grid = screen.getByRole("list", { name: "The 26 ISL letters" });
    expect(within(grid).getAllByRole("link")).toHaveLength(26);
    expect(within(grid).getByRole("link", { name: "Letter J" }).getAttribute("href")).toBe("/learn/sign/isl-alphabet-j");
    expect(grid.querySelectorAll("svg")).toHaveLength(26);
    expect(screen.getByText(/Hand shapes measured from photos in the ISLAN \(CC BY 4.0\) and RealSign \(CC0\) datasets/)).toBeDefined();
  });
});

describe("/learn with progress", () => {
  it("sums it up in one sentence with one next step", () => {
    render(<LearnOverview />);
    act(() => {
      progressStore.recordQuiz({ direction: "en-hi", category: "all", total: 5, correct: 4 });
      progressStore.toggleFavourite("isl-greetings-hello");
      progressStore.setLessonPosition(LESSONS[0].id, 2);
    });
    const summary = screen.getByRole("region", { name: "Where you are" });
    expect(summary.textContent).toContain("So far: 1 quiz taken, 1 word saved.");
    const links = within(summary).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toContain("Continue “Letters A to I” at item 3 of 9");
    expect(links[0].getAttribute("href")).toBe("/learn/alphabet#lesson-alphabet-a-i");
  });
});
