"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Checkbox, EmptyState, Input, Select } from "@/components/ui";
import { SIGNS, getCategory, signHref, type CategoryId } from "@/features/learning/content";
import { countByCategory, filterSigns } from "@/features/learning/search";
import { useProgress } from "@/features/learning/useProgress";
import { defineMessages, useI18n, useMessages } from "@/i18n";
import { SavedMark, fill, useSignWords } from "./shared";
import "./learn.css";

const messages = defineMessages({
  en: {
    search: "Search the list",
    searchHint: "English or Hindi, for example “water” or “पानी”.",
    category: "Category",
    all: "All categories",
    savedOnly: "Only saved",
    savedHint: "The bookmark beside a word saves it.",
    count: "{shown} of {total} shown",
    countAll: "{total} entries",
    countOne: "1 entry",
    more: "Show {count} more",
    noMatchTitle: "Nothing matches “{query}”",
    noMatchBody: "Check the spelling or try the other language.",
    clear: "Clear search",
    noSavedTitle: "Nothing saved here yet",
    noSavedBody: "Use the bookmark beside a word to keep it in this list.",
    showAll: "Show all words",
  },
  hi: {
    search: "सूची में खोजें",
    searchHint: "अंग्रेज़ी या हिंदी में, जैसे “water” या “पानी”।",
    category: "श्रेणी",
    all: "सभी श्रेणियाँ",
    savedOnly: "केवल सहेजे गए",
    savedHint: "शब्द के पास का बुकमार्क उसे सहेजता है।",
    count: "{total} में से {shown} दिख रहे हैं",
    countAll: "{total} प्रविष्टियाँ",
    countOne: "1 प्रविष्टि",
    more: "{count} और दिखाएँ",
    noMatchTitle: "“{query}” से कुछ नहीं मिला",
    noMatchBody: "वर्तनी जाँचें या दूसरी भाषा में लिखकर देखें।",
    clear: "खोज साफ़ करें",
    noSavedTitle: "यहाँ अभी कुछ सहेजा नहीं गया",
    noSavedBody: "किसी शब्द को इस सूची में रखने के लिए उसके पास का बुकमार्क दबाएँ।",
    showAll: "सभी शब्द दिखाएँ",
  },
});

/** Rows shown before "Show more". Keeps the page short on a phone. */
export const WORD_PAGE_SIZE = 24;

export type WordListProps = {
  /** The categories this list covers, in order. */
  categories: readonly CategoryId[];
  /** Without search and filters: for a short list of one category. */
  plain?: boolean;
};

/**
 * The compact list: word, the other language, category and the saved mark. Search and filters stay mounted while the
 * rows change, so the keyboard focus stays where the person is typing.
 */
export function WordList({ categories, plain = false }: WordListProps) {
  const t = useMessages(messages);
  const { locale } = useI18n();
  const signWords = useSignWords();
  const { state } = useProgress();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const countRef = useRef<HTMLParagraphElement>(null);
  /** Row whose saved mark was just pressed while only saved words are shown: that row is about to leave the list. */
  const leaving = useRef<number | null>(null);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [limit, setLimit] = useState(WORD_PAGE_SIZE);

  const pool = useMemo(() => SIGNS.filter((sign) => categories.includes(sign.category)), [categories]);
  const counts = useMemo(() => countByCategory(pool, { query }), [pool, query]);
  const results = useMemo(
    () => filterSigns(pool, { query, category, favouritesOnly: savedOnly, favourites: state.favourites }),
    [pool, query, category, savedOnly, state.favourites],
  );
  const shown = plain ? results : results.slice(0, limit);
  const rest = results.length - shown.length;

  // When a row leaves because its mark was removed, the focus would be lost with it. It goes to the word that took
  // the row's place, to the last word when there is none after it, or to the count when the list is empty.
  useEffect(() => {
    const row = leaving.current;
    if (row === null) return;
    leaving.current = null;
    const links = listRef.current?.querySelectorAll<HTMLElement>("li > a") ?? [];
    if (links.length === 0) countRef.current?.focus();
    else links[Math.min(row, links.length - 1)].focus();
  }, [results.length]);

  const showMore = () => {
    const first = shown.length;
    setLimit(limit + WORD_PAGE_SIZE);
    // The new rows start where the button was: put the focus on the first of them.
    requestAnimationFrame(() => listRef.current?.querySelectorAll<HTMLElement>("li > a")[first]?.focus());
  };
  const reset = () => {
    setQuery("");
    setCategory("all");
    setSavedOnly(false);
    setLimit(WORD_PAGE_SIZE);
    inputRef.current?.focus();
  };

  const trimmed = query.trim();
  return (
    <div className="flex flex-col gap-5">
      {plain ? null : (
        <>
          <div className="grid gap-x-6 gap-y-4 md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,28rem)_16rem_auto] lg:items-start">
            <Input
              ref={inputRef}
              type="search"
              label={t.search}
              hint={t.searchHint}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(WORD_PAGE_SIZE);
              }}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            <Select
              label={t.category}
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as CategoryId | "all");
                setLimit(WORD_PAGE_SIZE);
              }}
              options={[
                { value: "all", label: `${t.all} (${counts.all})` },
                ...categories.map((id) => ({ value: id, label: `${getCategory(id).title[locale]} (${counts[id]})` })),
              ]}
            />
            <Checkbox
              label={t.savedOnly}
              hint={t.savedHint}
              checked={savedOnly}
              onChange={(event) => {
                setSavedOnly(event.target.checked);
                setLimit(WORD_PAGE_SIZE);
              }}
              className="lg:pt-6"
            />
          </div>
          <p ref={countRef} tabIndex={-1} role="status" aria-live="polite" className="text-small text-muted outline-none">
            {results.length === 1
              ? t.countOne
              : rest > 0
                ? fill(t.count, { shown: shown.length, total: results.length })
                : fill(t.countAll, { total: results.length })}
          </p>
        </>
      )}

      {results.length === 0 ? (
        <EmptyState
          title={trimmed ? fill(t.noMatchTitle, { query: trimmed }) : t.noSavedTitle}
          action={
            <Button variant="secondary" onClick={reset}>
              {trimmed ? t.clear : t.showAll}
            </Button>
          }
        >
          {trimmed ? t.noMatchBody : t.noSavedBody}
        </EmptyState>
      ) : (
        <ul
          ref={listRef}
          className="learn-words"
          data-columns={shown.length > 8 || undefined}
          onClick={(event) => {
            const target = event.target as HTMLElement;
            const row = target.closest("li");
            if (!savedOnly || !row || !target.closest("button")) return;
            leaving.current = Array.prototype.indexOf.call(event.currentTarget.children, row);
          }}
        >
          {shown.map((sign) => {
            const words = signWords(sign);
            return (
              <li key={sign.id}>
                <Link href={signHref(sign.id)} prefetch={false}>
                  <span lang={words.primaryLang}>{words.primary}</span>
                  <span lang={words.secondaryLang}>{words.secondary ?? ""}</span>
                  <span>{getCategory(sign.category).title[locale]}</span>
                </Link>
                <SavedMark sign={sign} word={words.primary} />
              </li>
            );
          })}
        </ul>
      )}

      {rest > 0 ? (
        <div>
          <Button variant="secondary" onClick={showMore}>
            {fill(t.more, { count: Math.min(rest, WORD_PAGE_SIZE) })}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
