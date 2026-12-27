import type { ExperimentPlan } from "@/content/research/notes";
import type { Dataset, Reference, RoadmapItem, RtslrExperiment } from "@/content/research/types";

/**
 * The search of the R&D page: a list of places (headings, models, datasets,
 * experiments, references, roadmap items) and a plain word match over it.
 * No browser code here, so it can be tested on its own.
 */

/** Ids of the sections, repeated here so this file needs no client module. */
type Section =
  | "overview"
  | "architecture"
  | "models"
  | "features"
  | "datasets"
  | "experiments"
  | "benchmarks"
  | "references"
  | "roadmap";

export type SearchEntry = {
  /** Id of the element on the page. The result links to `#id`. */
  id: string;
  /** The section the place is in. A section itself names itself. */
  section: Section;
  title: string;
  /** Short second line: an id, the authors, a phase. */
  detail?: string;
  /** More words to match that are not shown. */
  keywords?: string;
  /** Record text stays English in the Hindi interface. */
  lang?: "en";
};

/** A shorter query matches almost everything, so it is not searched. */
export const MIN_QUERY_LENGTH = 2;

/** Lower case, Latin accents removed. Devanagari marks are kept. */
export function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Entries that contain every word of the query, in the order of the page. */
export function searchEntries<Entry extends SearchEntry>(entries: readonly Entry[], query: string): Entry[] {
  const cleaned = normalise(query);
  if (cleaned.length < MIN_QUERY_LENGTH) return [];
  const words = cleaned.split(/\s+/);
  return entries.filter((entry) => {
    const text = normalise(`${entry.title} ${entry.detail ?? ""} ${entry.keywords ?? ""} ${entry.id}`);
    return words.every((word) => text.includes(word));
  });
}

export type RecordSources = {
  datasets: readonly Dataset[];
  experiments: readonly RtslrExperiment[];
  plans: readonly ExperimentPlan[];
  references: readonly Reference[];
  roadmap: readonly RoadmapItem[];
};

/** The places that come from the research records. Their text is English. */
export function recordEntries({ datasets, experiments, plans, references, roadmap }: RecordSources): SearchEntry[] {
  return [
    ...datasets.map<SearchEntry>((dataset) => ({
      id: dataset.id,
      section: "datasets",
      title: dataset.name,
      keywords: `${dataset.signLanguage} ${dataset.license}`,
      lang: "en",
    })),
    ...experiments.map<SearchEntry>((record) => ({
      id: record.id,
      section: "experiments",
      title: record.title,
      detail: `${record.experimentId}, ${record.date}`,
      keywords: record.datasetVersion,
      lang: "en",
    })),
    ...plans.map<SearchEntry>((plan) => ({
      id: `plan-${plan.id}`,
      section: "experiments",
      title: plan.title,
      detail: plan.id,
      keywords: plan.question,
      lang: "en",
    })),
    ...references.map<SearchEntry>((reference) => ({
      id: reference.id,
      section: "references",
      title: reference.title,
      detail: [reference.authors.join(", "), reference.year].filter(Boolean).join(", "),
      keywords: reference.venue,
      lang: "en",
    })),
    ...roadmap.map<SearchEntry>((item) => ({
      id: item.id,
      section: "roadmap",
      title: item.title,
      detail: item.id,
      keywords: item.phase,
      lang: "en",
    })),
  ];
}
