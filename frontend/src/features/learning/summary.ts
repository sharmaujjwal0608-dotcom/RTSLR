/** What a learner has done so far, in a few counts, and the one thing to do next. Pure, no React. */

import { LESSONS, getSign, type Lesson } from "./content";
import { completedLessonCount, lessonStatus, lessonToContinue } from "./lessons";
import type { ProgressState } from "./progressStore";
import { summarizeCards } from "./srs";

export type NextStep =
  /** A lesson was left half way. */
  | { kind: "lesson"; lesson: Lesson; index: number; total: number }
  /** Signs the learner rated are due again today. */
  | { kind: "review"; due: number }
  | { kind: "quiz" };

export type ProgressSummary = {
  /** Signs with a self-rating. */
  rated: number;
  quizzes: number;
  lessonsDone: number;
  /** Saved signs that are still in the list. */
  saved: number;
  next: NextStep;
};

/**
 * The summary, or null while there is nothing to sum up: a first visit shows no progress at all, not a row of zeros.
 * `today` is the local day as YYYY-MM-DD.
 */
export function progressSummary(state: ProgressState, today: string): ProgressSummary | null {
  const cards = summarizeCards(state.cards, today);
  const saved = state.favourites.filter((id) => getSign(id)).length;
  const lessonsTouched = LESSONS.filter(
    (lesson) => lessonStatus(lesson, state).status !== "not-started" || state.savedLessons.includes(lesson.id),
  ).length;
  if (cards.rated + state.quizzes.length + saved + lessonsTouched === 0) return null;

  const lesson = lessonToContinue(state);
  const status = lesson ? lessonStatus(lesson, state) : undefined;
  const next: NextStep =
    lesson && status
      ? { kind: "lesson", lesson, index: status.index, total: status.total }
      : cards.dueToday > 0
        ? { kind: "review", due: cards.dueToday }
        : { kind: "quiz" };

  return { rated: cards.rated, quizzes: state.quizzes.length, lessonsDone: completedLessonCount(state), saved, next };
}
