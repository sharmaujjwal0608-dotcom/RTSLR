import { describe, expect, it } from "vitest";
import type { CommitEvent, RecognitionResult } from "@/types/recognition";
import type { DecisionOutput, EvidenceWindow, PipelineFrame, TeacherVerdict, TeacherVerifier } from "../contracts";
import { DecisionEngine, decisionConfigFromSettings, normalizeDecisionConfig } from "./decisionEngine";
import { AsyncTeacherCoordinator } from "./teacher";
import { FRAME_MS, noHands, pframe, result } from "./testHelpers";

type Run = { commits: CommitEvent[]; outputs: DecisionOutput[] };

function run(
  engine: DecisionEngine,
  from: number,
  to: number,
  res: (t: number) => RecognitionResult,
  frame: (t: number) => PipelineFrame,
): Run {
  const commits: CommitEvent[] = [];
  const outputs: DecisionOutput[] = [];
  for (let t = from; t < to; t += FRAME_MS) {
    const o = engine.update(res(t), frame(t));
    outputs.push(o);
    if (o.commit) commits.push(o.commit);
  }
  return { commits, outputs };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

async function runAsync(
  engine: DecisionEngine,
  from: number,
  to: number,
  res: (t: number) => RecognitionResult,
  frame: (t: number) => PipelineFrame,
): Promise<Run> {
  const commits: CommitEvent[] = [];
  const outputs: DecisionOutput[] = [];
  for (let t = from; t < to; t += FRAME_MS) {
    const o = engine.update(res(t), frame(t));
    outputs.push(o);
    if (o.commit) commits.push(o.commit);
    await flush();
  }
  return { commits, outputs };
}

const confidentA = (t: number) => result(t, [["a", 0.95], ["b", 0.03]]);

function fakeTeacher(answer: TeacherVerdict | null): TeacherVerifier & { calls: EvidenceWindow[] } {
  const calls: EvidenceWindow[] = [];
  return {
    id: "fake",
    available: true,
    calls,
    verify: (window) => {
      calls.push(window);
      return Promise.resolve(answer);
    },
    dispose: () => undefined,
  };
}

describe("DecisionEngine", () => {
  it("commits a confident static sign within 200 ms after evidence is ready, and not before", () => {
    const engine = new DecisionEngine();
    const evidenceSince = 300;
    const { commits, outputs } = run(engine, 0, 1500, confidentA, (t) => pframe(t, { evidenceSince }));
    expect(commits).toHaveLength(1);
    expect(commits[0].timestamp).toBeGreaterThanOrEqual(evidenceSince);
    expect(commits[0].timestamp - evidenceSince).toBeLessThanOrEqual(200);
    // Before evidence: candidate, never committed.
    const before = outputs.filter((o) => o.state.latest!.timestamp < evidenceSince);
    expect(before.every((o) => o.commit === null && o.state.phase === "candidate")).toBe(true);
    expect(before.at(-1)?.reason).toBe("awaiting_evidence");
  });

  it("emits legacy-shaped state and commit events", () => {
    const engine = new DecisionEngine();
    const { commits, outputs } = run(engine, 0, 600, confidentA, (t) => pframe(t, { evidenceSince: 0 }));
    expect(Object.keys(commits[0]).sort()).toEqual(["classId", "label", "modelId", "signLanguage", "timestamp"]);
    expect(commits[0]).toMatchObject({ classId: "a", label: "A", modelId: "fake-model", signLanguage: "ISL" });
    const state = outputs.at(-1)!.state;
    expect(Object.keys(state).sort()).toEqual(["classId", "holdProgress", "label", "latest", "phase"]);
    expect(outputs.some((o) => o.state.phase === "holding" && o.state.holdProgress > 0 && o.state.holdProgress < 1)).toBe(true);
  });

  it("rejects a flickering top label as unknown_sign", () => {
    const engine = new DecisionEngine();
    let i = 0;
    const flicker = (t: number) => (i++ % 2 === 0 ? result(t, [["a", 0.8], ["b", 0.7]]) : result(t, [["b", 0.8], ["a", 0.7]]));
    const { commits, outputs } = run(engine, 0, 2000, flicker, (t) => pframe(t, { evidenceSince: 0 }));
    expect(commits).toHaveLength(0);
    expect(outputs.at(-1)!.reason).toBe("unknown_sign");
  });

  it("rejects a steady but low-margin label as unknown_sign", () => {
    const engine = new DecisionEngine();
    const { commits, outputs } = run(engine, 0, 2000, (t) => result(t, [["a", 0.7], ["b", 0.65]]), (t) => pframe(t, { evidenceSince: 0 }));
    expect(commits).toHaveLength(0);
    expect(outputs.at(-1)!.reason).toBe("unknown_sign");
  });

  it("rejects a low-confidence label as unknown_sign", () => {
    const engine = new DecisionEngine({ minScore: 0.6 });
    const { commits, outputs } = run(engine, 0, 2000, (t) => result(t, [["a", 0.45], ["b", 0.1]]), (t) => pframe(t, { evidenceSince: 0 }));
    expect(commits).toHaveLength(0);
    expect(outputs.at(-1)!.reason).toBe("unknown_sign");
  });

  it("never commits a label from frames the model did not recognise", () => {
    const engine = new DecisionEngine();
    // floor 0.99: every result is "uncertain" even though candidates score 0.95.
    const { commits, outputs } = run(engine, 0, 2000, (t) => result(t, [["a", 0.95]], 0.99), (t) => pframe(t, { evidenceSince: 0 }));
    expect(commits).toHaveLength(0);
    expect(outputs.at(-1)!.reason).toBe("awaiting_recognized_frame");
  });

  it("commits the same letter once per segment and again in a new segment", () => {
    const engine = new DecisionEngine();
    const first = run(engine, 0, 3000, confidentA, (t) => pframe(t, { segmentId: 1, evidenceSince: 0 }));
    expect(first.commits).toHaveLength(1);
    expect(first.outputs.at(-1)!.reason).toBe("duplicate");
    expect(first.outputs.at(-1)!.state.phase).toBe("committed");

    const second = run(engine, 3000, 4000, confidentA, (t) => pframe(t, { segmentId: 2, evidenceSince: 3100 }));
    expect(second.commits).toHaveLength(1);
    expect(second.commits[0].timestamp - 3100).toBeLessThanOrEqual(200);
  });

  it("commits different letters within one segment", () => {
    const engine = new DecisionEngine();
    const a = run(engine, 0, 600, confidentA, (t) => pframe(t, { evidenceSince: 0 }));
    const b = run(engine, 600, 1500, (t) => result(t, [["b", 0.95], ["a", 0.02]]), (t) => pframe(t, { evidenceSince: 0 }));
    expect(a.commits.map((c) => c.classId)).toEqual(["a"]);
    expect(b.commits.map((c) => c.classId)).toEqual(["b"]);
  });

  it("repeatWhileHeld re-commits a held sign after cooldown + hold", () => {
    const engine = new DecisionEngine({ repeatWhileHeld: true, cooldownMs: 300 });
    const { commits } = run(engine, 0, 2000, confidentA, (t) => pframe(t, { evidenceSince: 0 }));
    expect(commits.length).toBeGreaterThanOrEqual(3);
  });

  it("releases the duplicate latch after the hands are gone long enough", () => {
    const engine = new DecisionEngine();
    const res = (t: number) => (t >= 600 && t < 1400 ? noHands(t) : confidentA(t));
    const { commits } = run(engine, 0, 2200, res, (t) => pframe(t, { evidenceSince: 0 }));
    expect(commits).toHaveLength(2);
  });

  it("lengthens the hold on poor frame quality", () => {
    const good = new DecisionEngine();
    const poor = new DecisionEngine();
    run(good, 0, 1500, confidentA, (t) => pframe(t, { evidenceSince: 100 }));
    run(poor, 0, 1500, confidentA, (t) => pframe(t, { evidenceSince: 100, quality: 0.4 }));
    const g = good.getLatencyStats();
    const p = poor.getLatencyStats();
    expect(g.count).toBe(1);
    expect(p.count).toBe(1);
    expect(p.p50!).toBeGreaterThan(g.p50!);
  });

  it("a held-over (occluded) hand reduces confidence", () => {
    const engine = new DecisionEngine();
    run(engine, 0, 300, (t) => result(t, [["a", 0.68], ["b", 0.1]]), (t) => pframe(t, { evidenceSince: 0, heldOver: true }));
    expect(engine.getDiagnostics()!.fused).toBeLessThan(0.6);
    expect(engine.getDiagnostics()!.reason).toBe("unknown_sign");
  });

  it("records commit latency statistics", () => {
    const engine = new DecisionEngine();
    expect(engine.getLatencyStats()).toEqual({ count: 0, p50: null, p95: null, mean: null, max: null });
    for (let s = 0; s < 5; s++) {
      const base = s * 1000;
      run(engine, base, base + 1000, confidentA, (t) => pframe(t, { segmentId: s + 1, evidenceSince: base + 100 }));
    }
    const stats = engine.getLatencyStats();
    expect(stats.count).toBe(5);
    expect(stats.p50!).toBeGreaterThanOrEqual(0);
    expect(stats.p95!).toBeLessThanOrEqual(200);
    expect(stats.p95!).toBeGreaterThanOrEqual(stats.p50!);
  });

  it("a confident teacher disagreement vetoes the commit for that segment", async () => {
    const teacher = fakeTeacher({ classId: "b", score: 0.9, latencyMs: 5 });
    const engine = new DecisionEngine({}, { teacher: new AsyncTeacherCoordinator(teacher) });
    // Medium-confidence sign: long enough hold for the verdict to arrive first.
    const res = (t: number) => result(t, [["a", 0.75], ["b", 0.1]]);
    const { commits, outputs } = await runAsync(engine, 0, 2000, res, (t) => pframe(t, { evidenceSince: 0 }));
    expect(teacher.calls).toHaveLength(1);
    expect(teacher.calls[0]).toMatchObject({ modelId: "fake-model", segmentId: 1 });
    expect(teacher.calls[0].frames.length).toBeGreaterThan(0);
    expect(commits).toHaveLength(0);
    expect(outputs.at(-1)!.reason).toBe("teacher_veto");

    // A new segment is judged afresh.
    teacher.calls.length = 0;
    const agreeing = new DecisionEngine({}, { teacher: new AsyncTeacherCoordinator(fakeTeacher({ classId: "a", score: 0.9, latencyMs: 5 })) });
    const ok = await runAsync(agreeing, 0, 2000, res, (t) => pframe(t, { evidenceSince: 0 }));
    expect(ok.commits).toHaveLength(1);
  });

  it("teacher agreement shortens the hold", async () => {
    const res = (t: number) => result(t, [["a", 0.75], ["b", 0.1]]);
    const alone = new DecisionEngine();
    await runAsync(alone, 0, 2000, res, (t) => pframe(t, { evidenceSince: 0 }));
    const helped = new DecisionEngine({}, { teacher: new AsyncTeacherCoordinator(fakeTeacher({ classId: "a", score: 0.95, latencyMs: 5 })) });
    await runAsync(helped, 0, 2000, res, (t) => pframe(t, { evidenceSince: 0 }));
    expect(alone.getLatencyStats().count).toBe(1);
    expect(helped.getLatencyStats().count).toBe(1);
    expect(helped.getLatencyStats().p50!).toBeLessThan(alone.getLatencyStats().p50!);
  });

  it("works without segmentation evidence when requireEvidence is off", () => {
    const engine = new DecisionEngine({ requireEvidence: false });
    const { commits } = run(engine, 0, 1000, confidentA, (t) => pframe(t, { evidenceSince: null }));
    expect(commits).toHaveLength(1);
  });

  it("reset forgets the segment and the cooldown", () => {
    const engine = new DecisionEngine();
    run(engine, 0, 600, confidentA, (t) => pframe(t, { evidenceSince: 0 }));
    engine.reset();
    const again = run(engine, 600, 1200, confidentA, (t) => pframe(t, { evidenceSince: 600 }));
    expect(again.commits).toHaveLength(1);
  });

  it("maps legacy settings and normalises config", () => {
    expect(decisionConfigFromSettings({ minScore: 0.55, holdSeconds: 0.5, cooldownSeconds: 1, repeatWhileHeld: true })).toEqual({
      minScore: 0.55,
      baseHoldMs: 500,
      cooldownMs: 1000,
      repeatWhileHeld: true,
    });
    const cfg = normalizeDecisionConfig({ minHoldMs: 500, maxHoldMs: 100, baseHoldMs: 50 });
    expect(cfg.maxHoldMs).toBe(500);
    expect(cfg.baseHoldMs).toBe(500);
  });
});
