/**
 * Shapes of the research records in `research/data/*.json` (owner: Agent 07).
 * The frontend reads copies made by `scripts/sync-research-data.mjs`.
 * Field names follow the JSON files exactly.
 */

export type Reference = {
  id: string;
  title: string;
  authors: string[];
  /** Null for documentation and web pages without a publication year. */
  year: number | null;
  venue: string;
  url: string;
  summary: string;
  verified: boolean;
  verificationNote: string;
};

export type DatasetMotion = "static" | "dynamic" | "both";

export type Dataset = {
  id: string;
  name: string;
  signLanguage: string;
  description: string;
  classes: string;
  size: string;
  signers: string;
  modality: string;
  staticOrDynamic: DatasetMotion;
  /** Licence wording exactly as recorded from the source page. */
  license: string;
  url: string;
  limitations: string;
  verified: boolean;
  verificationNote: string;
  usedByRtslr: boolean;
  /** What RTSLR used the dataset for. Required when `usedByRtslr` is true, absent otherwise. */
  usedFor?: string;
  /** Authors as written in local files, or a sentence saying they are not confirmed. */
  authors?: string;
};

export type PublishedBenchmark = {
  id: string;
  referenceId: string;
  signLanguage: string;
  task: string;
  classes: number | null;
  method: string;
  /** Names the metric and its unit. Metrics differ between rows. */
  metricName: string;
  metricValue: number;
  dataset: string;
  evaluationProtocol: string;
  caveat: string;
};

export type RoadmapStatus = "done" | "in_progress" | "planned";

export type RoadmapItem = {
  id: string;
  phase: string;
  title: string;
  description: string;
  status: RoadmapStatus;
  dependsOn: string[];
};

export type ExperimentMetric = {
  name: string;
  value: number;
  /** For example "%" or "ms". May be empty. */
  unit: string;
  /** Standard deviation across folds, or null when there is none. */
  spread: number | null;
};

/**
 * One executed RTSLR experiment run. Schema documented in
 * `research/experiments/EXPERIMENT_SPECS.md` ("Recording a result").
 * Records exist for the runs behind the shipped models; their ids (exp-00nn) are those of the
 * training workspace, not of the EXP-00n plans.
 */
export type RtslrExperiment = {
  id: string;
  /** Specification this run belongs to, e.g. "EXP-002". */
  experimentId: string;
  title: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  commit: string;
  datasetVersion: string;
  /**
   * People the result was measured on who were not in the training data. `null` means not known
   * (never "nobody"): `signersNote` then says why. Compare only through `meetsSignerMinimum`.
   */
  signers: number | null;
  /** Required when `signers` is null. */
  signersNote?: string;
  samples: number;
  protocol: string;
  featureVersion: string;
  seed: number;
  metrics: ExperimentMetric[];
  /** http(s) URL or a repository path to the saved artefacts. */
  artefactsUrl: string;
  notes?: string;
};

export type ResearchData = {
  references: Reference[];
  datasets: Dataset[];
  benchmarks: PublishedBenchmark[];
  roadmap: RoadmapItem[];
  experiments: RtslrExperiment[];
};
