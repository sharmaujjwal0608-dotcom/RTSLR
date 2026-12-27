import { describe, expect, it } from "vitest";
import { LESSONS, SIGNS } from "./content";
import { createProgressStore, emptyProgress } from "./progressStore";
import { progressSummary } from "./summary";

const TODAY = "2026-12-26";
const store = () => createProgressStore({ getStorage: () => null, now: () => new Date(2026, 11, 26, 10) });

describe("progressSummary", () => {
  it("is nothing on a first visit", () => {
    expect(progressSummary(emptyProgress(), TODAY)).toBeNull();
    expect(progressSummary(store().getSnapshot().state, TODAY)).toBeNull();
  });

  it("ignores a saved sign that is no longer in the list", () => {
    expect(progressSummary({ ...emptyProgress(), favourites: ["isl-old-removed"] }, TODAY)).toBeNull();
  });

  it("counts what was done and offers a quiz when nothing is waiting", () => {
    const s = store();
    s.toggleFavourite(SIGNS[30].id);
    s.recordQuiz({ direction: "en-hi", category: "all", total: 5, correct: 4 });
    expect(progressSummary(s.getSnapshot().state, TODAY)).toEqual({
      rated: 0,
      quizzes: 1,
      lessonsDone: 0,
      saved: 1,
      next: { kind: "quiz" },
    });
  });

  it("offers the signs that are due today", () => {
    const s = store();
    s.rateSign(SIGNS[40].id, "need-practice");
    s.rateSign(SIGNS[41].id, "need-practice");
    const summary = progressSummary(s.getSnapshot().state, TODAY);
    expect(summary?.rated).toBe(2);
    expect(summary?.next).toEqual({ kind: "review", due: 2 });
  });

  it("puts a half-finished lesson first", () => {
    const s = store();
    const lesson = LESSONS[0];
    s.rateSign(SIGNS[40].id, "need-practice");
    s.setLessonPosition(lesson.id, 2);
    expect(progressSummary(s.getSnapshot().state, TODAY)?.next).toEqual({
      kind: "lesson",
      lesson,
      index: 2,
      total: lesson.signIds.length,
    });
  });

  it("counts a finished lesson and no longer offers it", () => {
    const s = store();
    s.setLessonPosition(LESSONS[0].id, 1);
    s.completeLesson(LESSONS[0].id);
    const summary = progressSummary(s.getSnapshot().state, TODAY);
    expect(summary?.lessonsDone).toBe(1);
    expect(summary?.next).toEqual({ kind: "quiz" });
  });
});
