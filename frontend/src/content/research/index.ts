/**
 * Typed loader for the research records shown on /research.
 *
 * The JSON files under `./data` are copies of `RTSLR/research/data/*.json`
 * made by `frontend/scripts/sync-research-data.mjs`. Do not edit the copies.
 * No browser-only code is imported here, so server components can use it.
 */
import datasetsJson from "./data/datasets.json";
import benchmarksJson from "./data/published-benchmarks.json";
import referencesJson from "./data/references.json";
import roadmapJson from "./data/roadmap.json";
import experimentsJson from "./data/rtslr-experiments.json";
import { parseResearchData } from "./guards";
import type { ResearchData } from "./types";

let cached: ResearchData | null = null;

/** Validates on first use and throws `ResearchDataError` if a file is malformed. */
export function loadResearchData(): ResearchData {
  cached ??= parseResearchData({
    references: referencesJson,
    datasets: datasetsJson,
    benchmarks: benchmarksJson,
    roadmap: roadmapJson,
    experiments: experimentsJson,
  });
  return cached;
}

/**
 * Date on which the published sources (papers, dataset pages) were last opened and checked
 * (docs/RESEARCH_NOTES.md, header). Nothing on the web was re-checked after that for these records.
 */
export const SOURCES_CHECKED_ON = "2026-11-21";

/**
 * Date on which "used by RTSLR", the recorded runs and the roadmap statuses were checked against
 * local files only: the training workspace's result files, the downloaded datasets' own readme and
 * licence files, and this repository. Not a check of any web page.
 */
export const LOCAL_RECORDS_CHECKED_ON = "2026-12-26";

export * from "./types";
export { ResearchDataError } from "./guards";
