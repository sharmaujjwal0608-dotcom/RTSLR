"use client";

import { TextLink } from "@/components/ui";
import { categoryHref } from "@/features/learning/content";
import { lessonAnchor } from "@/features/learning/lessons";
import { progressSummary } from "@/features/learning/summary";
import { useProgress } from "@/features/learning/useProgress";
import { defineMessages, useI18n, useMessages } from "@/i18n";
import { fill, useToday } from "./shared";

const messages = defineMessages({
  en: {
    title: "Where you are",
    soFar: "So far: {parts}.",
    rated: ["1 sign rated", "{count} signs rated"],
    quizzes: ["1 quiz taken", "{count} quizzes taken"],
    lessons: ["1 lesson finished", "{count} lessons finished"],
    saved: ["1 word saved", "{count} words saved"],
    onlyStarted: "You have started a lesson.",
    nextLesson: "Continue “{lesson}” at item {index} of {total}",
    nextReview: ["Practise the 1 sign that is due today", "Practise the {count} signs that are due today"],
    nextQuiz: "Take a meaning quiz",
  },
  hi: {
    title: "आप कहाँ तक पहुँचे",
    soFar: "अब तक: {parts}।",
    rated: ["1 संकेत आँका", "{count} संकेत आँके"],
    quizzes: ["1 क्विज़ दिया", "{count} क्विज़ दिए"],
    lessons: ["1 पाठ पूरा किया", "{count} पाठ पूरे किए"],
    saved: ["1 शब्द सहेजा", "{count} शब्द सहेजे"],
    onlyStarted: "आपने एक पाठ शुरू किया है।",
    nextLesson: "“{lesson}” को {total} में से आइटम {index} से जारी रखें",
    nextReview: ["आज दोहराने वाले 1 संकेत का अभ्यास करें", "आज दोहराने वाले {count} संकेतों का अभ्यास करें"],
    nextQuiz: "अर्थ क्विज़ दें",
  },
});

const plural = (forms: readonly string[], count: number) => fill(forms[count === 1 ? 0 : 1], { count });

/**
 * One sentence about what the learner has done and one link to what comes next. Renders nothing on a first visit,
 * and nothing until the saved progress has been read.
 */
export function ProgressSummary({ className }: { className?: string }) {
  const t = useMessages(messages);
  const { locale } = useI18n();
  const { ready, state } = useProgress();
  const today = useToday();
  const summary = ready && today ? progressSummary(state, today) : null;
  if (!summary) return null;

  const parts = [
    summary.rated > 0 ? plural(t.rated, summary.rated) : "",
    summary.quizzes > 0 ? plural(t.quizzes, summary.quizzes) : "",
    summary.lessonsDone > 0 ? plural(t.lessons, summary.lessonsDone) : "",
    summary.saved > 0 ? plural(t.saved, summary.saved) : "",
  ].filter(Boolean);
  const { next } = summary;

  return (
    <section aria-labelledby="learn-progress-summary" className={className}>
      <h2 id="learn-progress-summary" className="text-h4 text-ink">
        {t.title}
      </h2>
      <p className="mt-1 text-body text-muted">
        {parts.length > 0 ? fill(t.soFar, { parts: parts.join(", ") }) : t.onlyStarted}
      </p>
      {next.kind === "lesson" ? (
        <TextLink arrow href={`${categoryHref(next.lesson.category)}#${lessonAnchor(next.lesson.id)}`}>
          {fill(t.nextLesson, { lesson: next.lesson.title[locale], index: next.index + 1, total: next.total })}
        </TextLink>
      ) : next.kind === "review" ? (
        <TextLink arrow href="/learn/practice">
          {plural(t.nextReview, next.due)}
        </TextLink>
      ) : (
        <TextLink arrow href="/learn/practice">
          {t.nextQuiz}
        </TextLink>
      )}
    </section>
  );
}
