"use client";

import { Bookmark, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button, VisuallyHidden } from "@/components/ui";
import { lessonsInCategory, type CategoryId, type Lesson } from "@/features/learning/content";
import { lessonAnchor, lessonStatus } from "@/features/learning/lessons";
import { useProgress } from "@/features/learning/useProgress";
import { defineMessages, useI18n, useMessages } from "@/i18n";
import { LessonPlayer } from "./LessonPlayer";
import { fill } from "./shared";

const messages = defineMessages({
  en: {
    items: "{count} items",
    notStarted: "not started",
    inProgress: "at item {index} of {total}",
    completed: "completed",
    start: "Start",
    resume: "Resume",
    review: "Go through again",
    close: "Close",
    save: "Save lesson",
    unsave: "Remove from saved",
  },
  hi: {
    items: "{count} आइटम",
    notStarted: "शुरू नहीं हुआ",
    inProgress: "{total} में से आइटम {index} पर",
    completed: "पूरा हुआ",
    start: "शुरू करें",
    resume: "जारी रखें",
    review: "फिर से देखें",
    close: "बंद करें",
    save: "पाठ सहेजें",
    unsave: "सहेजे गए से हटाएँ",
  },
});

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => window.location.hash;
const readServerHash = () => "";

/** Lesson id named by the URL fragment (`#lesson-<id>`), or null. */
function useLessonFromHash(): string | null {
  const hash = useSyncExternalStore(subscribeHash, readHash, readServerHash);
  const prefix = `#${lessonAnchor("")}`;
  return hash.startsWith(prefix) ? hash.slice(prefix.length) : null;
}

/**
 * The lessons of some categories, one row each. A lesson opens in place and keeps its position in the saved progress.
 * Each row has the id `lesson-<id>`, so a link from another page can open it.
 */
export function LessonList({ categories }: { categories: readonly CategoryId[] }) {
  const t = useMessages(messages);
  const { locale } = useI18n();
  const { state, store } = useProgress();
  const fromHash = useLessonFromHash();
  // undefined: follow the URL fragment. null: the learner closed the lesson.
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const openLessonId = chosen === undefined ? fromHash : chosen;

  const row = (lesson: Lesson) => {
    const status = lessonStatus(lesson, state);
    const open = openLessonId === lesson.id;
    const saved = state.savedLessons.includes(lesson.id);
    const title = lesson.title[locale];
    const panelId = `${lessonAnchor(lesson.id)}-panel`;
    const stateText =
      status.status === "completed"
        ? t.completed
        : status.status === "in-progress"
          ? fill(t.inProgress, { index: status.index + 1, total: status.total })
          : t.notStarted;
    const openLabel = status.status === "completed" ? t.review : status.status === "in-progress" ? t.resume : t.start;

    return (
      <li key={lesson.id} id={lessonAnchor(lesson.id)} className="scroll-mt-24 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="text-h4 text-ink">{title}</h3>
            <p className="text-small text-muted">
              {fill(t.items, { count: status.total })}, {stateText}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              leadingIcon={<Bookmark className={saved ? "fill-current" : undefined} />}
              onClick={() => store.toggleSavedLesson(lesson.id)}
            >
              {saved ? t.unsave : t.save}
              <VisuallyHidden>: {title}</VisuallyHidden>
            </Button>
            <Button
              variant="secondary"
              aria-expanded={open}
              aria-controls={panelId}
              icon={open ? <ChevronUp /> : <ChevronDown />}
              onClick={() => setChosen(open ? null : lesson.id)}
            >
              {open ? t.close : openLabel}
              <VisuallyHidden>: {title}</VisuallyHidden>
            </Button>
          </div>
        </div>
        <div id={panelId} hidden={!open} className="mt-5 max-w-reading">
          {open ? <LessonPlayer lesson={lesson} /> : null}
        </div>
      </li>
    );
  };

  return <ul className="divide-y divide-line border-y border-line">{categories.flatMap(lessonsInCategory).map(row)}</ul>;
}
