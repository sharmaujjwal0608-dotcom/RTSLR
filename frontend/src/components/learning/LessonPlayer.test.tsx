// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LESSONS } from "@/features/learning/content";
import { progressStore } from "@/features/learning/progressStore";
import { LessonPlayer } from "./LessonPlayer";

afterEach(() => {
  cleanup();
  progressStore.reset();
});

const lesson = LESSONS.find((entry) => entry.id === "greetings-polite")!;

describe("LessonPlayer", () => {
  it("offers to mark the lesson complete on the last item, and no longer once it is complete", () => {
    render(<LessonPlayer lesson={lesson} />);
    expect(screen.queryByRole("button", { name: "Mark lesson complete" })).toBeNull();
    for (let i = 1; i < lesson.signIds.length; i += 1) fireEvent.click(screen.getByRole("button", { name: "Next item" }));

    fireEvent.click(screen.getByRole("button", { name: "Mark lesson complete" }));
    expect(screen.getByText("Lesson complete")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Mark lesson complete" })).toBeNull();
    // What comes next is offered in the note.
    expect(screen.getByRole("link", { name: "Practise these words" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Previous item" })).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Start lesson again" }));
    expect(screen.queryByText("Lesson complete")).toBeNull();
    expect(screen.getByRole("button", { name: "Next item" })).toBeDefined();
  });

  it("still shows no active completion button when a finished lesson is opened again", () => {
    progressStore.completeLesson(lesson.id);
    render(<LessonPlayer lesson={lesson} />);
    for (let i = 1; i < lesson.signIds.length; i += 1) {
      const next = screen.queryByRole("button", { name: "Next item" });
      if (next) fireEvent.click(next);
    }
    expect(screen.queryByRole("button", { name: "Mark lesson complete" })).toBeNull();
  });
});
