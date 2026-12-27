import { describe, expect, it } from "vitest";
import {
  ResearchDataError,
  checkDataset,
  checkRtslrExperiment,
  isDataset,
  isHttpUrl,
  isPublishedBenchmark,
  isReference,
  isRoadmapItem,
  isRtslrExperiment,
  meetsSignerMinimum,
  parseRecords,
  parseResearchData,
} from "./guards";
import { loadResearchData } from "./index";
import { EXPERIMENT_PLANS } from "./notes";
import type { Dataset, PublishedBenchmark, Reference, RoadmapItem, RtslrExperiment } from "./types";

const reference: Reference = {
  id: "ref-test",
  title: "A test reference",
  authors: ["A. Author"],
  year: null,
  venue: "Test venue",
  url: "https://example.org/paper",
  summary: "Summary.",
  verified: true,
  verificationNote: "Opened.",
};

const dataset: Dataset = {
  id: "ds-test",
  name: "Test set",
  signLanguage: "ISL",
  description: "Description.",
  classes: "26 letters",
  size: "100 images",
  signers: "3",
  modality: "RGB images",
  staticOrDynamic: "static",
  license: "licence not stated on source page",
  url: "https://example.org/data",
  limitations: "Small.",
  verified: false,
  verificationNote: "Not verified.",
  usedByRtslr: false,
};

const benchmark: PublishedBenchmark = {
  id: "pb-test",
  referenceId: "ref-test",
  signLanguage: "ISL",
  task: "Static alphabet classification",
  classes: 26,
  method: "Landmarks + classifier",
  metricName: "Accuracy (%)",
  metricValue: 90,
  dataset: "Private",
  evaluationProtocol: "Random split",
  caveat: "Not an RTSLR result.",
};

const roadmapItem: RoadmapItem = {
  id: "rm-a",
  phase: "Phase 0",
  title: "Title",
  description: "Description.",
  status: "planned",
  dependsOn: [],
};

/** Shape-only fixture for tests. Not a result. */
const experiment: RtslrExperiment = {
  id: "run-test-1",
  experimentId: "EXP-002",
  title: "Fixture run",
  date: "2027-01-15",
  commit: "abc1234",
  datasetVersion: "fixture-v0",
  signers: 3,
  samples: 120,
  protocol: "leave-one-signer-out",
  featureVersion: "rtslr-features-1",
  seed: 7,
  metrics: [{ name: "Fixture metric", value: 12.5, unit: "%", spread: null }],
  artefactsUrl: "research/artefacts/fixture",
};

describe("record guards", () => {
  it("accept well-formed records", () => {
    expect(isReference(reference)).toBe(true);
    expect(isDataset(dataset)).toBe(true);
    expect(isPublishedBenchmark(benchmark)).toBe(true);
    expect(isPublishedBenchmark({ ...benchmark, classes: null })).toBe(true);
    expect(isRoadmapItem(roadmapItem)).toBe(true);
    expect(isRoadmapItem({ ...roadmapItem, status: "in_progress" })).toBe(true);
    expect(isRtslrExperiment(experiment)).toBe(true);
  });

  it("reject non-objects", () => {
    for (const value of [null, undefined, "x", 3, [], [reference]]) {
      expect(isReference(value)).toBe(false);
      expect(isDataset(value)).toBe(false);
      expect(isPublishedBenchmark(value)).toBe(false);
      expect(isRoadmapItem(value)).toBe(false);
      expect(isRtslrExperiment(value)).toBe(false);
    }
  });

  it("reject references with wrong field types", () => {
    expect(isReference({ ...reference, authors: "A. Author" })).toBe(false);
    expect(isReference({ ...reference, authors: [] })).toBe(false);
    expect(isReference({ ...reference, year: "2020" })).toBe(false);
    expect(isReference({ ...reference, verified: "yes" })).toBe(false);
    expect(isReference({ ...reference, title: "  " })).toBe(false);
  });

  it("reject links that are not http(s)", () => {
    expect(isHttpUrl("https://example.org")).toBe(true);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,x")).toBe(false);
    expect(isHttpUrl("/relative")).toBe(false);
    expect(isHttpUrl(42)).toBe(false);
    expect(isReference({ ...reference, url: "javascript:alert(1)" })).toBe(false);
    expect(isDataset({ ...dataset, url: "ftp://example.org/x" })).toBe(false);
  });

  it("reject datasets with an unknown sign type or a missing verification note", () => {
    expect(isDataset({ ...dataset, staticOrDynamic: "moving" })).toBe(false);
    const withoutNote: Record<string, unknown> = { ...dataset };
    delete withoutNote.verificationNote;
    expect(checkDataset(withoutNote)).toEqual(["verificationNote: expected a non-empty string"]);
    expect(isDataset({ ...dataset, usedByRtslr: "no" })).toBe(false);
  });

  it("reject benchmarks whose value is not a finite number", () => {
    expect(isPublishedBenchmark({ ...benchmark, metricValue: "98.1" })).toBe(false);
    expect(isPublishedBenchmark({ ...benchmark, metricValue: Number.NaN })).toBe(false);
    expect(isPublishedBenchmark({ ...benchmark, classes: 0 })).toBe(false);
  });

  it("reject roadmap items with an unknown status", () => {
    expect(isRoadmapItem({ ...roadmapItem, status: "finished" })).toBe(false);
    expect(isRoadmapItem({ ...roadmapItem, dependsOn: [1] })).toBe(false);
  });

  it("reject experiments without metrics, provenance or a real date", () => {
    expect(isRtslrExperiment({ ...experiment, metrics: [] })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, artefactsUrl: "" })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, signers: 2.5 })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, date: "2027-02-30" })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, date: "15 Jan 2027" })).toBe(false);
    expect(
      checkRtslrExperiment({ ...experiment, metrics: [{ name: "m", value: "high", unit: "", spread: null }] }),
    ).toEqual(["metrics[0].value: expected a finite number"]);
  });
});

describe("parseRecords", () => {
  it("returns the records when all are valid", () => {
    expect(parseRecords("datasets.json", [dataset], checkDataset)).toEqual([dataset]);
    expect(parseRecords("rtslr-experiments.json", [], checkRtslrExperiment)).toEqual([]);
  });

  it("throws with the file name, the record and the field", () => {
    const bad = { ...dataset, id: "ds-bad", license: "" };
    let failure: unknown;
    try {
      parseRecords("datasets.json", [dataset, bad], checkDataset);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(ResearchDataError);
    expect((failure as ResearchDataError).file).toBe("datasets.json");
    expect((failure as ResearchDataError).problems).toEqual(["[1] ds-bad: license: expected a non-empty string"]);
  });

  it("rejects a non-array and duplicate ids", () => {
    expect(() => parseRecords("datasets.json", { datasets: [] }, checkDataset)).toThrowError(/expected a JSON array/);
    expect(() => parseRecords("datasets.json", [dataset, dataset], checkDataset)).toThrowError(/duplicate id/);
  });
});

describe("parseResearchData", () => {
  const valid = {
    references: [reference],
    datasets: [dataset],
    benchmarks: [benchmark],
    roadmap: [roadmapItem, { ...roadmapItem, id: "rm-b", dependsOn: ["rm-a"] }],
    experiments: [],
  };

  it("accepts a consistent set of files", () => {
    const data = parseResearchData(valid);
    expect(data.benchmarks).toHaveLength(1);
    expect(data.experiments).toEqual([]);
  });

  it("rejects a benchmark that cites an unknown reference", () => {
    expect(() =>
      parseResearchData({ ...valid, benchmarks: [{ ...benchmark, referenceId: "ref-missing" }] }),
    ).toThrowError(/ref-missing/);
  });

  it("rejects a roadmap item that depends on an unknown item or on itself", () => {
    expect(() => parseResearchData({ ...valid, roadmap: [{ ...roadmapItem, dependsOn: ["rm-zz"] }] })).toThrowError(
      /rm-zz/,
    );
    expect(() => parseResearchData({ ...valid, roadmap: [{ ...roadmapItem, dependsOn: ["rm-a"] }] })).toThrowError(
      /rm-a/,
    );
  });
});

describe("optional and nullable fields", () => {
  it("accepts signers: null only with a reason", () => {
    expect(isRtslrExperiment({ ...experiment, signers: null, signersNote: "Not known: no signer ids." })).toBe(true);
    expect(isRtslrExperiment({ ...experiment, signers: null })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, signers: null, signersNote: " " })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, signers: undefined })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, signers: -1 })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, signers: 2.5 })).toBe(false);
    expect(isRtslrExperiment({ ...experiment, signers: "12" })).toBe(false);
  });

  it("never lets an unknown signer count meet a minimum", () => {
    expect(meetsSignerMinimum(null, 0)).toBe(false);
    expect(meetsSignerMinimum(null, 5)).toBe(false);
    expect(meetsSignerMinimum(Number.NaN, 0)).toBe(false);
    expect(meetsSignerMinimum(4, 5)).toBe(false);
    expect(meetsSignerMinimum(5, 5)).toBe(true);
  });

  it("requires usedFor exactly when a dataset is marked as used", () => {
    expect(isDataset({ ...dataset, usedByRtslr: true })).toBe(false);
    expect(isDataset({ ...dataset, usedByRtslr: true, usedFor: "Training letters." })).toBe(true);
    expect(isDataset({ ...dataset, usedByRtslr: false, usedFor: "Training letters." })).toBe(false);
    expect(isDataset({ ...dataset, usedByRtslr: false, authors: "A. Person" })).toBe(true);
    expect(isDataset({ ...dataset, usedByRtslr: false, authors: "" })).toBe(false);
  });
});

describe("loadResearchData (the synced copies of research/data)", () => {
  const data = loadResearchData();

  it("loads and validates all five files", () => {
    expect(data.references.length).toBeGreaterThan(0);
    expect(data.datasets.length).toBeGreaterThan(0);
    expect(data.benchmarks.length).toBeGreaterThan(0);
    expect(data.roadmap.length).toBeGreaterThan(0);
    expect(Array.isArray(data.experiments)).toBe(true);
  });

  // Until 2026-12-26 this test pinned "no dataset is used by RTSLR". That stopped being true when the
  // experimental models shipped, so the pin now names the datasets and demands evidence for each one.
  const USED_DATASETS = [
    "ds-hannure-isl-alphabet",
    "ds-include",
    "ds-isl-fs",
    "ds-mendeley-islan",
    "ds-nitj-islc-cb",
    "ds-realsign",
  ];
  const extra = (record: object, key: string): unknown => (record as Record<string, unknown>)[key];

  it("marks as used exactly the datasets behind the shipped models, each with licence, source and stated use", () => {
    const used = data.datasets.filter((item) => item.usedByRtslr);
    expect(used.map((item) => item.id).sort()).toEqual(USED_DATASETS);
    for (const item of used) {
      expect(item.verified, item.id).toBe(true);
      expect(item.license, item.id).not.toMatch(/not confirmed|not stated|unknown|unverified/i);
      expect(String(extra(item, "usedFor") ?? "").trim().length, item.id).toBeGreaterThan(40);
      expect(String(extra(item, "authors") ?? "").trim().length, item.id).toBeGreaterThan(0);
    }
    for (const item of data.datasets.filter((entry) => !entry.usedByRtslr)) {
      expect(extra(item, "usedFor"), item.id).toBeUndefined();
    }
    expect(data.datasets.every((item) => item.verificationNote.length > 0)).toBe(true);
  });

  it("keeps the non-commercial dataset to the research model and out of the letters-and-words models", () => {
    const nonCommercial = data.datasets.filter((item) => item.usedByRtslr && /NC|non-?commercial/i.test(item.license));
    expect(nonCommercial.map((item) => item.id)).toEqual(["ds-isl-fs"]);
    expect(String(extra(nonCommercial[0], "usedFor"))).toMatch(/^The fingerspelling research model only\./);
    for (const run of data.experiments.filter((entry) => entry.experimentId !== "exp-0012")) {
      expect(run.datasetVersion, run.id).toMatch(/No ISL-FS data or weights/);
    }
  });

  it("does not name a data source for the older letters-only model", () => {
    const mentions = data.datasets.filter((item) => /older letters-only model/.test(String(extra(item, "usedFor"))));
    expect(mentions.length).toBeGreaterThan(0);
    for (const item of mentions) expect(String(extra(item, "usedFor")), item.id).toMatch(/data source is not confirmed/);
  });

  it("records a run only with its result file, its sample sizes and what it does not show", () => {
    const planIds = new Set(EXPERIMENT_PLANS.map((plan) => plan.id));
    expect(data.experiments.length).toBeGreaterThan(0);
    for (const run of data.experiments) {
      expect(run.artefactsUrl, run.id).toMatch(/\.json$/);
      expect(run.notes ?? "", run.id).toMatch(/Not shown: /);
      expect(run.notes ?? "", run.id).toMatch(/copied from/i);
      // A real run must not light up a plan that was never run as written.
      expect(planIds.has(run.experimentId), run.id).toBe(false);
      for (const metric of run.metrics) {
        // No percentages and no bare numbers: a share says so and gives its n, a count gives its total.
        expect(metric.unit, `${run.id}: ${metric.name}`).not.toBe("%");
        expect(/\(n (= \d+|not recorded)/.test(metric.name) || /^of \d+ /.test(metric.unit), `${run.id}: ${metric.name}`).toBe(true);
        if (metric.unit === "") expect(metric.value, `${run.id}: ${metric.name}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("claims no test on five or more unseen people and no forbidden praise in any run", () => {
    for (const run of data.experiments) {
      expect(meetsSignerMinimum(run.signers, 5), run.id).toBe(false);
      // A known count is explained in the protocol; an unknown one carries its reason and is never 0.
      if (run.signers === null) expect(run.signersNote ?? "", run.id).toMatch(/^Not known: /);
      else expect(run.protocol, run.id).toMatch(new RegExp(`"Signers" is ${run.signers}\\b`));
      const text = [run.title, run.datasetVersion, run.protocol, run.notes ?? "", ...run.metrics.map((m) => m.name)].join(" ");
      expect(text, run.id).not.toMatch(/\b(accurate|reliable|reliably|validated|translates|interpreter)\b/i);
    }
  });

  it("records an unknown number of unseen people as null, never as 0", () => {
    const unknown = data.experiments.filter((run) => run.signers === null).map((run) => run.experimentId);
    expect(unknown.sort()).toEqual(["exp-0013", "exp-0014"]);
    expect(data.experiments.some((run) => run.signers === 0)).toBe(false);
  });

  it("gives the shipped Stage A model no locked-test figure", () => {
    const shipped = data.experiments.find((run) => run.experimentId === "exp-0016");
    expect(shipped).toBeDefined();
    expect(shipped!.protocol).toMatch(/locked test was not run again/);
    expect(shipped!.metrics.some((metric) => /locked test/i.test(metric.name))).toBe(false);
  });

  it("marks a roadmap item done only when everything it depends on is done", () => {
    const status = new Map(data.roadmap.map((item) => [item.id, item.status]));
    for (const item of data.roadmap.filter((entry) => entry.status === "done")) {
      for (const id of item.dependsOn) expect(status.get(id), `${item.id} -> ${id}`).toBe("done");
    }
  });

  it("labels every published benchmark as not an RTSLR result", () => {
    for (const row of data.benchmarks) expect(row.caveat).toMatch(/not an RTSLR result/);
  });

  it("returns the same validated object on repeated calls", () => {
    expect(loadResearchData()).toBe(data);
  });
});
