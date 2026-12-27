"use client";

import { ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Button, EmptyState, IconButton, Input } from "@/components/ui";
import { EXPERIMENT_PLANS } from "@/content/research/notes";
import { MODEL_RECORDS } from "@/content/research/system";
import type { Dataset, Reference, RoadmapItem, RtslrExperiment } from "@/content/research/types";
import { defineMessages, useMessages } from "@/i18n";
import { cn } from "@/lib/cn";
import { experimentMessages } from "./Experiments";
import { featureMessages } from "./FeatureSpec";
import { modelMessages } from "./ModelExplorer";
import { overviewMessages } from "./Overview";
import { benchmarkMessages } from "./PublishedBenchmarks";
import { useActiveSection, useHashNavigation } from "./navigation";
import { MIN_QUERY_LENGTH, recordEntries, searchEntries, type SearchEntry } from "./searchIndex";
import { SECTION_IDS, isSectionId, sectionTitles } from "./sections";

const messages = defineMessages({
  en: {
    contents: "On this page",
    openSearch: "Search the notes",
    search: "Search the notes",
    searchHint: "Headings, models, datasets, experiments, references and roadmap items",
    clear: "Clear search",
    results: (count: number) => (count === 1 ? "1 result" : `${count} results`),
    resultsLabel: "Search results",
    section: "Section",
    emptyTitle: (query: string) => `Nothing matches “${query}”`,
    empty: "Try one shorter word, such as the name of a model, a dataset or an author.",
  },
  hi: {
    contents: "इस पेज पर",
    openSearch: "नोट्स में खोजें",
    search: "नोट्स में खोजें",
    searchHint: "शीर्षक, मॉडल, डेटासेट, प्रयोग, संदर्भ और रोडमैप की मदें",
    clear: "खोज हटाएँ",
    results: (count: number) => (count === 1 ? "1 नतीजा" : `${count} नतीजे`),
    resultsLabel: "खोज के नतीजे",
    section: "अनुभाग",
    emptyTitle: (query: string) => `“${query}” से कुछ नहीं मिला`,
    empty: "एक छोटा शब्द आज़माएँ, जैसे किसी मॉडल, डेटासेट या लेखक का नाम।",
  },
});

export type ResearchContentsProps = {
  datasets: readonly Dataset[];
  experiments: readonly RtslrExperiment[];
  references: readonly Reference[];
  roadmap: readonly RoadmapItem[];
};

/** Every place the search can lead to, in the order of the page. */
function useSearchIndex({ datasets, experiments, references, roadmap }: ResearchContentsProps): SearchEntry[] {
  const titles = useMessages(sectionTitles);
  const overview = useMessages(overviewMessages);
  const models = useMessages(modelMessages);
  const features = useMessages(featureMessages);
  const experiment = useMessages(experimentMessages);
  const benchmarks = useMessages(benchmarkMessages);

  return useMemo(() => {
    const headings: SearchEntry[] = [
      ...SECTION_IDS.map<SearchEntry>((id) => ({ id, section: id, title: titles[id] })),
      { id: "overview-goal", section: "overview", title: overview.goalTitle },
      { id: "overview-established", section: "overview", title: overview.establishedTitle },
      { id: "overview-assumed", section: "overview", title: overview.assumedTitle },
      ...MODEL_RECORDS.map<SearchEntry>((model) => ({
        id: `model-${model.key}`,
        section: "models",
        title: models.titles[model.key],
        keywords: `${model.name} ${model.id ?? ""}`,
      })),
      { id: "features-steps", section: "features", title: features.steps },
      { id: "features-single", section: "features", title: features.singleTitle },
      { id: "features-dual", section: "features", title: features.dualTitle },
      { id: "features-why", section: "features", title: features.whyTitle },
      { id: "experiment-results", section: "experiments", title: experiment.resultsTitle },
      { id: "experiment-plans", section: "experiments", title: experiment.plansTitle },
      { id: "benchmarks-legacy", section: "benchmarks", title: benchmarks.legacyTitle },
    ];
    const records = recordEntries({ datasets, experiments, plans: EXPERIMENT_PLANS, references, roadmap });
    const order = (entry: SearchEntry) => SECTION_IDS.indexOf(entry.section);
    // The sort keeps equal entries in the order given: a section first, then its headings, then its records.
    return [...headings, ...records].sort((a, b) => order(a) - order(b));
  }, [titles, overview, models, features, experiment, benchmarks, datasets, experiments, references, roadmap]);
}

/**
 * The way around the R&D page: a search and the list of sections. From `lg`
 * it stands at the left and stays in view. Below that it is a bar under the
 * site header with a button that opens the same list, so any section is two
 * taps away. Render it as a direct child of the element that wraps the whole
 * document: it is sticky against that element.
 */
export function ResearchContents(props: ResearchContentsProps) {
  const t = useMessages(messages);
  const titles = useMessages(sectionTitles);
  const [active, setActive] = useActiveSection();
  useHashNavigation();

  const index = useSearchIndex(props);
  const [query, setQuery] = useState("");
  const searching = query.trim().length >= MIN_QUERY_LENGTH;
  const results = useMemo(() => searchEntries(index, query), [index, query]);

  // Only the phone bar uses `open`; from `lg` the panel is always shown.
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLOListElement>(null);

  // A tap outside closes the phone panel.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function openSearch() {
    // Shown at once, so the keyboard of a phone comes up with this same tap.
    flushSync(() => setOpen(true));
    inputRef.current?.focus();
  }

  function clearSearch() {
    setQuery("");
    inputRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    if (query && event.target === inputRef.current) {
      // First Escape empties the field, also where the browser would not.
      event.preventDefault();
      setQuery("");
    } else if (open) {
      setOpen(false);
      toggleRef.current?.focus();
    }
  }

  /** A link in the panel was followed: mark its section and put the phone panel away. */
  function onPanelClick(event: MouseEvent<HTMLElement>) {
    const href = event.target instanceof Element ? event.target.closest("a")?.getAttribute("href") : null;
    if (!href?.startsWith("#")) return;
    const section = index.find((entry) => entry.id === href.slice(1))?.section;
    if (section && isSectionId(section)) setActive(section);
    setOpen(false);
  }

  return (
    <nav
      ref={navRef}
      aria-label={t.contents}
      onKeyDown={onKeyDown}
      className="sticky top-header z-sticky -mx-gutter mb-8 border-b border-line bg-background px-gutter lg:static lg:z-auto lg:col-span-3 lg:mx-0 lg:mb-0 lg:border-b-0 lg:px-0 print:hidden"
    >
      <div className="flex items-center gap-2 py-2 lg:hidden">
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-mark text-left"
        >
          <span className="flex min-w-0 flex-col">
            <span className="text-caption text-muted">{t.contents}</span>
            <span className="truncate text-small font-semibold text-ink">{titles[active]}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn("ml-auto size-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
          />
        </button>
        <IconButton label={t.openSearch} aria-expanded={open} aria-controls={panelId} onClick={openSearch}>
          <Search />
        </IconButton>
      </div>

      <div
        id={panelId}
        onClick={onPanelClick}
        className={cn(
          // From `lg` the rail scrolls, so it clips: the padding leaves room for focus rings,
          // and the equal negative margin keeps the text on the page grid.
          open ? "block" : "hidden",
          "absolute inset-x-0 top-full max-h-[calc(100svh-var(--header-height)-4rem)] overflow-y-auto overscroll-contain border-b border-line bg-background px-gutter pt-3 pb-6 shadow-lift",
          "lg:sticky lg:inset-x-auto lg:top-header lg:block lg:max-h-[calc(100svh-var(--header-height))] lg:-ml-2 lg:border-b-0 lg:pt-10 lg:pr-6 lg:pb-8 lg:pl-2 lg:shadow-none",
        )}
      >
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            // Enter moves to the first result; a second Enter follows it.
            resultsRef.current?.querySelector("a")?.focus();
          }}
        >
          <Input
            ref={inputRef}
            type="search"
            label={t.search}
            hint={t.searchHint}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            enterKeyHint="search"
          />
        </form>

        {/* Always on the page, so a screen reader hears the number when it changes. */}
        <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1", searching && "mt-4 min-h-11")}>
          <p role="status" aria-live="polite" className="text-small font-semibold text-ink">
            {searching ? t.results(results.length) : ""}
          </p>
          {query ? (
            <Button variant="ghost" size="sm" className="-mr-3" onClick={clearSearch}>
              {t.clear}
            </Button>
          ) : null}
        </div>

        {searching ? (
          results.length === 0 ? (
            <EmptyState compact title={t.emptyTitle(query.trim())} className="mt-2">
              {t.empty}
            </EmptyState>
          ) : (
            <ol ref={resultsRef} aria-label={t.resultsLabel} className="mt-2 flex flex-col border-t border-line">
              {results.map((entry) => (
                <li key={entry.id} className="border-b border-line">
                  <a href={`#${entry.id}`} className="group/result flex min-h-11 flex-col justify-center rounded-mark py-2">
                    <span
                      lang={entry.lang}
                      className="text-small font-semibold text-ink decoration-line-strong underline-offset-4 group-hover/result:underline"
                    >
                      {entry.title}
                    </span>
                    <span className="text-caption text-muted">
                      {entry.id === entry.section ? t.section : titles[entry.section]}
                      {entry.detail ? <span lang={entry.lang}>, {entry.detail}</span> : null}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          )
        ) : (
          <>
            <p className="mt-6 mb-2 hidden text-small font-semibold text-ink lg:block">{t.contents}</p>
            <ol className="mt-4 flex flex-col border-l border-line lg:mt-0">
              {SECTION_IDS.map((id) => {
                const current = id === active;
                return (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      aria-current={current ? "location" : undefined}
                      className={cn(
                        "-ml-px flex min-h-11 items-center border-l-2 py-2 pl-4 text-small transition-colors",
                        current
                          ? "border-brand-ink font-semibold text-brand-ink"
                          : "border-transparent text-muted hover:border-line-strong hover:text-ink",
                      )}
                    >
                      {titles[id]}
                    </a>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </nav>
  );
}
