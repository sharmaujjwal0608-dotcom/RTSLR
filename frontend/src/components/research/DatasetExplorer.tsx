"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Disclosure, EmptyState, ExternalLink, Input, Select } from "@/components/ui";
import {
  EMPTY_DATASET_FILTER,
  datasetFilterOptions,
  filterDatasets,
  isFilterActive,
  type DatasetFilter,
  type VerificationFilter,
} from "@/content/research/datasetFilter";
import type { Dataset, DatasetMotion } from "@/content/research/types";
import { defineMessages, useMessages } from "@/i18n";
import { commonMessages } from "./sections";
import { REVEAL_EVENT } from "./navigation";
import { DocSection, Fact, VerifiedBadge, entryTargetClass } from "./parts";

const messages = defineMessages({
  en: {
    intro:
      "The datasets RTSLR has used come first, each with what it was used for. After them come the other ISL datasets found in the source survey. Licence and size are recorded as the source page states them, and \"unverified\" means the page could not be opened.",
    filters: "Filter datasets",
    search: "Search",
    searchHint: "Name, classes, licence or description",
    language: "Sign language",
    motion: "Sign type",
    verification: "Verification",
    all: "All",
    motions: { static: "Static", dynamic: "Dynamic", both: "Static and dynamic" } satisfies Record<DatasetMotion, string>,
    count: (shown: number, total: number) => `Showing ${shown} of ${total} datasets`,
    reset: "Clear filters",
    emptyTitle: "No dataset matches these filters",
    empty: "Remove a filter or clear the search to see the full list.",
    listLabel: "Datasets",
    classes: "Classes",
    size: "Size",
    signers: "Signers",
    modality: "Modality",
    licence: "Licence, as recorded",
    usedByRtslr: "Used by RTSLR",
    usedFor: "What RTSLR used it for",
    authors: "Authors, as recorded",
    more: "Signers, format, authors and how this record was checked",
    openSource: "Open the source page",
  },
  hi: {
    intro:
      "पहले वे डेटासेट हैं जिनका RTSLR ने उपयोग किया है, और हर एक के साथ लिखा है कि किस काम में। उनके बाद स्रोत सर्वेक्षण में मिले बाक़ी ISL डेटासेट हैं। लाइसेंस और आकार वैसे ही दर्ज हैं जैसे स्रोत पेज पर लिखे हैं, और \"असत्यापित\" का अर्थ है कि वह पेज खोला नहीं जा सका।",
    filters: "डेटासेट छाँटें",
    search: "खोजें",
    searchHint: "नाम, श्रेणियाँ, लाइसेंस या विवरण",
    language: "सांकेतिक भाषा",
    motion: "संकेत का प्रकार",
    verification: "सत्यापन",
    all: "सभी",
    motions: { static: "स्थिर", dynamic: "गतिशील", both: "स्थिर और गतिशील" } satisfies Record<DatasetMotion, string>,
    count: (shown: number, total: number) => `${total} में से ${shown} डेटासेट दिखाए जा रहे हैं`,
    reset: "फ़िल्टर हटाएँ",
    emptyTitle: "इन फ़िल्टरों से कोई डेटासेट मेल नहीं खाता",
    empty: "पूरी सूची देखने के लिए कोई फ़िल्टर हटाएँ या खोज साफ़ करें।",
    listLabel: "डेटासेट",
    classes: "श्रेणियाँ",
    size: "आकार",
    signers: "संकेतकर्ता",
    modality: "माध्यम",
    licence: "लाइसेंस, जैसा दर्ज है",
    usedByRtslr: "RTSLR द्वारा उपयोग",
    usedFor: "RTSLR ने किस काम में लिया",
    authors: "लेखक, जैसे दर्ज हैं",
    more: "संकेतकर्ता, माध्यम, लेखक और इस अभिलेख की जाँच",
    openSource: "स्रोत पेज खोलें",
  },
});

function DatasetEntry({ dataset }: { dataset: Dataset }) {
  const t = useMessages(messages);
  const common = useMessages(commonMessages);
  const headingId = `${dataset.id}-name`;
  return (
    <li>
      <article
        id={dataset.id}
        aria-labelledby={headingId}
        tabIndex={-1}
        className={`${entryTargetClass} pt-10`}
      >
        <header className="flex flex-col gap-3">
          <h3 id={headingId} lang="en" className="max-w-reading text-h3 break-words text-ink">
            {dataset.name}
          </h3>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-muted">
            <VerifiedBadge verified={dataset.verified} />
            <span>
              <span lang="en">{dataset.signLanguage}</span>, {t.motions[dataset.staticOrDynamic]}
            </span>
          </p>
        </header>

        <p lang="en" className="mt-4 max-w-reading text-body text-ink">
          {dataset.description}
        </p>

        {/* First what a reader decides on: use, licence, size, limits. */}
        <dl className="mt-6 grid max-w-reading gap-y-5">
          <Fact label={t.usedByRtslr}>{dataset.usedByRtslr ? common.yes : common.no}</Fact>
          {dataset.usedFor ? (
            <Fact label={t.usedFor}>
              <span lang="en">{dataset.usedFor}</span>
            </Fact>
          ) : null}
          <Fact label={t.licence}>
            <span lang="en">{dataset.license}</span>
          </Fact>
        </dl>
        <dl className="mt-5 grid max-w-reading gap-x-8 gap-y-5 sm:grid-cols-2">
            <Fact label={t.classes}>
              <span lang="en">{dataset.classes}</span>
            </Fact>
            <Fact label={t.size}>
              <span lang="en">{dataset.size}</span>
            </Fact>
        </dl>
        <dl className="mt-5 grid max-w-reading gap-y-5">
          <Fact label={common.limitations}>
            <span lang="en">{dataset.limitations}</span>
          </Fact>
          <Fact label={common.source}>
            <ExternalLink href={dataset.url} newTabLabel={common.newTab} className="text-small">
              {t.openSource}
            </ExternalLink>
          </Fact>
        </dl>

        <Disclosure summary={t.more} className="mt-4">
          <dl className="grid max-w-reading gap-y-5 pt-1">
            <Fact label={t.signers}>
              <span lang="en">{dataset.signers}</span>
            </Fact>
            <Fact label={t.modality}>
              <span lang="en">{dataset.modality}</span>
            </Fact>
            {dataset.authors ? (
              <Fact label={t.authors}>
                <span lang="en">{dataset.authors}</span>
              </Fact>
            ) : null}
            <Fact label={common.verificationNote}>
              <span lang="en">{dataset.verificationNote}</span>
            </Fact>
          </dl>
        </Disclosure>
      </article>
    </li>
  );
}

/** The datasets RTSLR has used, then the rest; the order of the records is kept inside each group. */
export function usedFirst(datasets: readonly Dataset[]): Dataset[] {
  return [...datasets.filter((dataset) => dataset.usedByRtslr), ...datasets.filter((dataset) => !dataset.usedByRtslr)];
}

export function DatasetExplorer({ datasets }: { datasets: Dataset[] }) {
  const t = useMessages(messages);
  const common = useMessages(commonMessages);
  const [filter, setFilter] = useState<DatasetFilter>(EMPTY_DATASET_FILTER);

  const options = useMemo(() => datasetFilterOptions(datasets), [datasets]);
  const shown = useMemo(() => usedFirst(filterDatasets(datasets, filter)), [datasets, filter]);
  const update = (patch: Partial<DatasetFilter>) => setFilter((current) => ({ ...current, ...patch }));

  // A link or a search result may point to a dataset the filters have taken out of the list.
  useEffect(() => {
    const onReveal = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (datasets.some((dataset) => dataset.id === id)) setFilter(EMPTY_DATASET_FILTER);
    };
    window.addEventListener(REVEAL_EVENT, onReveal);
    return () => window.removeEventListener(REVEAL_EVENT, onReveal);
  }, [datasets]);

  return (
    <DocSection id="datasets" intro={<p>{t.intro}</p>}>
      <form
        role="search"
        aria-label={t.filters}
        onSubmit={(event) => event.preventDefault()}
        className="grid max-w-narrow gap-5 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Input
          label={t.search}
          hint={t.searchHint}
          type="search"
          value={filter.query}
          onChange={(event) => update({ query: event.target.value })}
        />
        <Select
          label={t.language}
          value={filter.language}
          onChange={(event) => update({ language: event.target.value })}
          options={[
            { value: "all", label: t.all },
            ...options.languages.map((language) => ({ value: language, label: language })),
          ]}
        />
        <Select
          label={t.motion}
          value={filter.motion}
          onChange={(event) => update({ motion: event.target.value as DatasetFilter["motion"] })}
          options={[
            { value: "all", label: t.all },
            ...options.motions.map((motion) => ({ value: motion, label: t.motions[motion] })),
          ]}
        />
        <Select
          label={t.verification}
          value={filter.verification}
          onChange={(event) => update({ verification: event.target.value as VerificationFilter })}
          options={[
            { value: "all", label: t.all },
            { value: "verified", label: common.verified },
            { value: "unverified", label: common.unverified },
          ]}
        />
      </form>

      <div className="mt-5 flex min-h-11 max-w-narrow flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-small text-ink">
          {t.count(shown.length, datasets.length)}
        </p>
        {isFilterActive(filter) ? (
          <Button variant="secondary" onClick={() => setFilter(EMPTY_DATASET_FILTER)}>
            {t.reset}
          </Button>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState title={t.emptyTitle} className="mt-4 max-w-narrow">
          {t.empty}
        </EmptyState>
      ) : (
        <ul aria-label={t.listLabel} className="mt-2 flex max-w-narrow flex-col border-t border-line">
          {shown.map((dataset) => (
            <DatasetEntry key={dataset.id} dataset={dataset} />
          ))}
        </ul>
      )}
    </DocSection>
  );
}
