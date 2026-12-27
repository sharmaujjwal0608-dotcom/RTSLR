/**
 * Decision engine (pipeline stage 9, Agent 4): a drop-in alternative to the
 * legacy `Stabilizer` that also uses the richer `PipelineFrame`
 * (frame quality, occlusion, segmentation) and an optional async teacher.
 *
 * Per frame:
 *   1. Candidate. Each label the model reports (result.classId, else candidates)
 *      keeps an EMA of its score over the current segment; the candidate is the
 *      label with the highest EMA. A label the model never produced cannot become
 *      a candidate, and a commit additionally needs the CURRENT frame to be
 *      `recognized` with that exact classId.
 *
 *   2. Confidence fusion (all terms 0..1):
 *        ema   = EMA_α(score of candidate)   over the segment (α = emaAlpha; absent → 0)
 *        a     = agreement: share of the last `agreementWindow` frames whose top label = candidate
 *        q     = PipelineFrame.quality (1 if unknown)
 *        occ   = occlusionPenalty if a hand is held over (not detected this frame)
 *              + overlapPenalty   if the two hands overlap (0 by default: ISL fingerspelling touches)
 *        S     = ema − agreementWeight·(1 − a) − qualityWeight·(1 − q) − occ
 *      Teacher (only once a verdict for this segment exists):
 *        agrees           F = (1 − teacherWeight)·S + teacherWeight·t
 *        disagrees, t ≥ teacherVetoScore → veto (no commit in this segment for this label)
 *        disagrees, t <  teacherVetoScore → F = S − teacherWeight·t
 *        none             F = S
 *      With perfect agreement, quality and no occlusion F equals the student EMA,
 *      so the user's min-score slider keeps its meaning.
 *
 *   3. Unknown-sign rejection (reason "unknown_sign"): F < minScore, or
 *      margin = top1 − top2 of the current frame < marginMin, or a < minAgreement,
 *      or the top label flipped ≥ maxFlips times in the agreement window.
 *
 *   4. Adaptive hold. certainty u = clamp((F − minScore)/(confidentScore − minScore))
 *                                 · clamp(margin / marginFull)
 *        hold = u ≥ 0.5 ? lerp(baseHoldMs → minHoldMs, 2u − 1) : lerp(maxHoldMs → baseHoldMs, 2u)
 *        hold *= 1 + qualityHoldGain·(1 − q);  hold *= teacherAgreeHoldScale if the teacher agreed
 *        hold clamped to [minHoldMs, maxHoldMs]
 *      The hold is measured from max(candidate start, segment evidenceSince, end of
 *      cooldown, last failed gate), so a confident static sign commits ~minHoldMs
 *      after the segmenter declares evidence ready.
 *
 *   5. Duplicates: a label commits at most once per segmentId. A repeated letter
 *      ("LL") needs a new segment (or a hands-gone gap ≥ latchReleaseMs), unless
 *      repeatWhileHeld, where it re-commits after cooldown + hold like the legacy path.
 *
 * Output `StabilizedState` and `CommitEvent` have exactly the legacy shapes.
 * The engine is pure with respect to time (it uses the frame's timestamp).
 */

import type { CommitEvent, FrameFeatures, RecognitionResult, SignLanguage, StabilizedState, StabilizerPhase } from "@/types/recognition";
import type { Decider, DecisionOutput, PipelineFrame } from "../contracts";
import type { AsyncTeacherCoordinator, SegmentVerdict } from "./teacher";

export type DecisionConfig = {
  /** Fused confidence below this is "unknown_sign". Same meaning as the legacy minScore. Default 0.6. */
  minScore: number;
  /** Fused confidence at/above which a sign counts as fully confident (u = 1). Default 0.85. */
  confidentScore: number;
  /** Hold at medium certainty (u = 0.5). Maps from the legacy holdSeconds. Default 400. */
  baseHoldMs: number;
  /** Hold for a very confident sign. Default 120. */
  minHoldMs: number;
  /** Hold for a barely-passing sign. Default 1200. */
  maxHoldMs: number;
  /** Top1 − top2 below this rejects the frame as unknown_sign. Default 0.1. */
  marginMin: number;
  /** Margin that counts as fully separated (for the certainty term). Default 0.4. */
  marginFull: number;
  /** Legacy semantics: a held pose commits again after every cooldown + hold. Default false. */
  repeatWhileHeld: boolean;
  /** Pause after a commit. Default 250. */
  cooldownMs: number;
  /** EMA smoothing factor per frame. Default 0.4. */
  emaAlpha: number;
  /** Frames used for agreement and flip counting. Default 8. */
  agreementWindow: number;
  /** Minimum agreement share. Default 0.5. */
  minAgreement: number;
  /** Top-label changes within the window that mean "flickering". Default 3. */
  maxFlips: number;
  /** Frames needed in the segment before a commit. Default 3. */
  minFrames: number;
  agreementWeight: number;
  qualityWeight: number;
  /** Hold lengthening for poor frames: hold × (1 + gain·(1 − quality)). Default 1.5. */
  qualityHoldGain: number;
  occlusionPenalty: number;
  overlapPenalty: number;
  teacherWeight: number;
  teacherVetoScore: number;
  teacherAgreeHoldScale: number;
  /** Frames sent to the teacher. Default 16. */
  teacherWindowFrames: number;
  /** Missing evidence longer than this clears the candidate. Default 300. */
  releaseMs: number;
  /** Hands gone at least this long also releases the per-segment duplicate latch. Default 600. */
  latchReleaseMs: number;
  /** true: wait for SegmentState evidence before holding. false: hold from candidate start. Default true. */
  requireEvidence: boolean;
};

export const DEFAULT_DECISION_CONFIG: DecisionConfig = {
  minScore: 0.6,
  confidentScore: 0.85,
  baseHoldMs: 400,
  minHoldMs: 120,
  maxHoldMs: 1200,
  marginMin: 0.1,
  marginFull: 0.4,
  repeatWhileHeld: false,
  cooldownMs: 250,
  emaAlpha: 0.4,
  agreementWindow: 8,
  minAgreement: 0.5,
  maxFlips: 3,
  minFrames: 3,
  agreementWeight: 0.3,
  qualityWeight: 0.2,
  qualityHoldGain: 1.5,
  occlusionPenalty: 0.1,
  overlapPenalty: 0,
  teacherWeight: 0.3,
  teacherVetoScore: 0.7,
  teacherAgreeHoldScale: 0.5,
  teacherWindowFrames: 16,
  releaseMs: 300,
  latchReleaseMs: 600,
  requireEvidence: true,
};

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = (v: number): number => (Number.isFinite(v) ? clamp(v, 0, 1) : 0);

export function normalizeDecisionConfig(partial: Partial<DecisionConfig> = {}): DecisionConfig {
  const m = { ...DEFAULT_DECISION_CONFIG, ...partial };
  const minHoldMs = Math.max(0, m.minHoldMs);
  const maxHoldMs = Math.max(minHoldMs, m.maxHoldMs);
  const minScore = clamp01(m.minScore);
  return {
    ...m,
    minScore,
    confidentScore: clamp(m.confidentScore, Math.min(1, minScore + 1e-3), 1),
    minHoldMs,
    maxHoldMs,
    baseHoldMs: clamp(m.baseHoldMs, minHoldMs, maxHoldMs),
    marginMin: clamp01(m.marginMin),
    marginFull: Math.max(1e-3, m.marginFull),
    cooldownMs: Math.max(0, m.cooldownMs),
    emaAlpha: clamp(m.emaAlpha, 0.01, 1),
    agreementWindow: Math.max(1, Math.floor(m.agreementWindow)),
    minAgreement: clamp01(m.minAgreement),
    maxFlips: Math.max(1, Math.floor(m.maxFlips)),
    minFrames: Math.max(1, Math.floor(m.minFrames)),
    teacherWeight: clamp01(m.teacherWeight),
    teacherVetoScore: clamp01(m.teacherVetoScore),
    teacherAgreeHoldScale: clamp01(m.teacherAgreeHoldScale),
    teacherWindowFrames: Math.max(1, Math.floor(m.teacherWindowFrames)),
    releaseMs: Math.max(0, m.releaseMs),
    latchReleaseMs: Math.max(0, m.latchReleaseMs),
  };
}

/** Maps the Studio's legacy settings onto the engine (holdSeconds → baseHoldMs). */
export function decisionConfigFromSettings(settings: {
  minScore?: number;
  holdSeconds?: number;
  cooldownSeconds?: number;
  repeatWhileHeld?: boolean;
}): Partial<DecisionConfig> {
  const out: Partial<DecisionConfig> = {};
  if (settings.minScore !== undefined) out.minScore = settings.minScore;
  if (settings.holdSeconds !== undefined) out.baseHoldMs = settings.holdSeconds * 1000;
  if (settings.cooldownSeconds !== undefined) out.cooldownMs = settings.cooldownSeconds * 1000;
  if (settings.repeatWhileHeld !== undefined) out.repeatWhileHeld = settings.repeatWhileHeld;
  return out;
}

export type LatencyStats = { count: number; p50: number | null; p95: number | null; mean: number | null; max: number | null };

/** Diagnostics for the most recent frame (benchmarks, debug overlays). */
export type DecisionDiagnostics = {
  candidate: string | null;
  fused: number;
  ema: number;
  margin: number;
  agreement: number;
  flips: number;
  quality: number;
  holdMs: number;
  teacher: "none" | "pending" | "agree" | "disagree" | "veto";
  reason: string | undefined;
};

type LabelInfo = { label: string; ema: number };

const MAX_LATENCY_SAMPLES = 2000;

export type DecisionEngineOptions = {
  teacher?: AsyncTeacherCoordinator | null;
};

export class DecisionEngine implements Decider {
  private config: DecisionConfig;
  private readonly teacher: AsyncTeacherCoordinator | null;

  // Segment memory
  private segmentId: number | null = null;
  private labels = new Map<string, LabelInfo>();
  private tops: (string | null)[] = [];
  private framesInSegment = 0;
  private committedInSegment = new Set<string>();
  private teacherFrames: FrameFeatures[] = [];
  private vetoed = new Set<string>();

  // Candidate / hold memory
  private candidate: string | null = null;
  private candidateSince = 0;
  private gateFailedAt = -Infinity;
  private lastEvidenceAt: number | null = null;
  private cooldownUntil = -Infinity;
  private lastCommitClassId: string | null = null;

  private latencies: number[] = [];
  private lastDiagnostics: DecisionDiagnostics | null = null;

  constructor(config: Partial<DecisionConfig> = {}, options: DecisionEngineOptions = {}) {
    this.config = normalizeDecisionConfig(config);
    this.teacher = options.teacher ?? null;
  }

  getConfig(): DecisionConfig {
    return this.config;
  }

  setConfig(partial: Partial<DecisionConfig>): void {
    this.config = normalizeDecisionConfig({ ...this.config, ...partial });
  }

  getDiagnostics(): DecisionDiagnostics | null {
    return this.lastDiagnostics;
  }

  /** Commit latency (commit time − SegmentState.evidenceSince) over all commits since construction / clearLatencyStats. */
  getLatencyStats(): LatencyStats {
    const n = this.latencies.length;
    if (n === 0) return { count: 0, p50: null, p95: null, mean: null, max: null };
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const pick = (p: number) => sorted[Math.min(n - 1, Math.max(0, Math.ceil(p * n) - 1))];
    return {
      count: n,
      p50: pick(0.5),
      p95: pick(0.95),
      mean: sorted.reduce((s, v) => s + v, 0) / n,
      max: sorted[n - 1],
    };
  }

  clearLatencyStats(): void {
    this.latencies = [];
  }

  reset(): void {
    this.segmentId = null;
    this.clearSegment();
    this.cooldownUntil = -Infinity;
    this.lastCommitClassId = null;
    this.lastDiagnostics = null;
    this.teacher?.reset();
  }

  private clearSegment(): void {
    this.labels = new Map();
    this.tops = [];
    this.framesInSegment = 0;
    this.committedInSegment = new Set();
    this.teacherFrames = [];
    this.vetoed = new Set();
    this.clearCandidate();
    this.lastEvidenceAt = null;
  }

  private clearCandidate(): void {
    this.candidate = null;
    this.candidateSince = 0;
    this.gateFailedAt = -Infinity;
  }

  update(result: RecognitionResult, frame: PipelineFrame): DecisionOutput {
    const cfg = this.config;
    const now = Number.isFinite(frame.timestamp) ? frame.timestamp : result.timestamp;
    const segment = frame.segment;
    const inCooldown = now < this.cooldownUntil;

    /* 0. Segment boundary. */
    if (this.segmentId !== segment.segmentId) {
      this.segmentId = segment.segmentId;
      this.clearSegment();
    }

    const out = (
      phase: StabilizerPhase,
      holdProgress: number,
      reason: string | undefined,
      commit: CommitEvent | null = null,
      diag?: Partial<DecisionDiagnostics>,
    ): DecisionOutput => {
      const info = this.candidate ? this.labels.get(this.candidate) : undefined;
      const state: StabilizedState = {
        phase,
        classId: phase === "idle" ? null : this.candidate,
        label: phase === "idle" ? null : (info?.label ?? null),
        holdProgress: clamp01(holdProgress),
        latest: result,
      };
      this.lastDiagnostics = {
        candidate: this.candidate,
        fused: 0,
        ema: info?.ema ?? 0,
        margin: 0,
        agreement: 0,
        flips: 0,
        quality: 1,
        holdMs: 0,
        teacher: "none",
        reason,
        ...diag,
      };
      return reason === undefined ? { state, commit } : { state, commit, reason };
    };

    /* 1. Evidence from the model. Only labels the model produced are tracked. */
    const scores = observedScores(result);
    if (scores.size === 0) {
      const gap = this.lastEvidenceAt === null ? Infinity : now - this.lastEvidenceAt;
      if (gap > cfg.releaseMs) this.clearCandidate();
      if (gap >= cfg.latchReleaseMs) {
        // Hands gone for a while: same letter may be signed again even without a new segment.
        this.committedInSegment.clear();
        this.vetoed.clear();
        this.labels.clear();
        this.tops = [];
        this.framesInSegment = 0;
        this.teacherFrames = [];
        this.lastEvidenceAt = null;
      }
      if (!this.candidate) return out(inCooldown ? "cooldown" : "idle", 0, "no_evidence");
      return out(inCooldown ? "cooldown" : "holding", 0, "no_evidence");
    }
    this.lastEvidenceAt = now;
    this.framesInSegment += 1;
    this.teacherFrames.push(frame.features);
    if (this.teacherFrames.length > cfg.teacherWindowFrames) this.teacherFrames.shift();

    const alpha = cfg.emaAlpha;
    for (const [classId, info] of this.labels) {
      const s = scores.get(classId);
      info.ema = alpha * (s?.score ?? 0) + (1 - alpha) * info.ema;
      if (s) info.label = s.label;
    }
    for (const [classId, s] of scores) {
      if (!this.labels.has(classId)) this.labels.set(classId, { label: s.label, ema: s.score });
    }
    // Forget labels that have decayed to nothing (keeps the map tiny).
    for (const [classId, info] of this.labels) if (info.ema < 0.01 && !scores.has(classId)) this.labels.delete(classId);

    const top = topOf(scores);
    this.tops.push(top);
    if (this.tops.length > cfg.agreementWindow) this.tops.shift();

    /* 2. Candidate = highest EMA. */
    let best: string | null = null;
    let bestEma = -Infinity;
    for (const [classId, info] of this.labels) {
      if (info.ema > bestEma) {
        best = classId;
        bestEma = info.ema;
      }
    }
    if (best !== this.candidate) {
      this.candidate = best;
      this.candidateSince = now;
      this.gateFailedAt = -Infinity;
    }
    const candidate = this.candidate as string;
    const info = this.labels.get(candidate) as LabelInfo;

    /* 3. Fusion. */
    let agreeCount = 0;
    let flips = 0;
    for (let i = 0; i < this.tops.length; i++) {
      if (this.tops[i] === candidate) agreeCount += 1;
      if (i > 0 && this.tops[i] !== this.tops[i - 1]) flips += 1;
    }
    const agreement = agreeCount / this.tops.length;
    const quality = clamp01(Number.isFinite(frame.quality) ? frame.quality : 1);
    const occ =
      (frame.occlusion?.heldOver ? cfg.occlusionPenalty : 0) + (frame.occlusion?.handsOverlap ? cfg.overlapPenalty : 0);
    const student = info.ema - cfg.agreementWeight * (1 - agreement) - cfg.qualityWeight * (1 - quality) - occ;

    const candScore = scores.get(candidate)?.score ?? 0;
    let runnerUp = 0;
    for (const [classId, s] of scores) if (classId !== candidate && s.score > runnerUp) runnerUp = s.score;
    const margin = candScore - runnerUp;

    let fused = student;
    let teacherState: DecisionDiagnostics["teacher"] = "none";
    const verdict: SegmentVerdict | null = this.teacher ? this.teacher.getVerdict(segment.segmentId) : null;
    if (verdict && verdict.studentClassId === candidate) {
      const t = verdict.verdict;
      if (t.classId === candidate) {
        fused = (1 - cfg.teacherWeight) * student + cfg.teacherWeight * t.score;
        teacherState = "agree";
      } else if (t.score >= cfg.teacherVetoScore) {
        this.vetoed.add(candidate);
        teacherState = "veto";
      } else {
        fused = student - cfg.teacherWeight * t.score;
        teacherState = "disagree";
      }
    } else if (this.teacher?.isPending(segment.segmentId)) {
      teacherState = "pending";
    }
    if (this.vetoed.has(candidate)) teacherState = "veto";

    const diag: Partial<DecisionDiagnostics> = { fused, margin, agreement, flips, quality, teacher: teacherState };

    /* 4. Duplicate latch (shown as committed, like the legacy latch). */
    if (!cfg.repeatWhileHeld && this.committedInSegment.has(candidate)) {
      return out(inCooldown ? "cooldown" : "committed", 1, "duplicate", null, diag);
    }

    /* 5. Teacher veto. */
    if (teacherState === "veto") {
      this.gateFailedAt = now;
      return out(inCooldown ? "cooldown" : "candidate", 0, "teacher_veto", null, diag);
    }

    /* 6. Unknown-sign rejection. */
    const flickering = this.tops.length >= 2 && flips >= cfg.maxFlips;
    if (fused < cfg.minScore || margin < cfg.marginMin || agreement < cfg.minAgreement || flickering) {
      this.gateFailedAt = now;
      return out(inCooldown ? "cooldown" : "candidate", 0, "unknown_sign", null, diag);
    }

    /* 7. Evidence from segmentation. evidenceSince is authoritative; evidenceReady may be a one-frame edge. */
    const evidenceSince = segment.evidenceSince ?? (segment.evidenceReady ? now : null);
    if (cfg.requireEvidence && evidenceSince === null) {
      return out(inCooldown ? "cooldown" : "candidate", 0, "awaiting_evidence", null, diag);
    }

    /* 8. Adaptive hold. */
    const uConf = clamp01((fused - cfg.minScore) / (cfg.confidentScore - cfg.minScore));
    const uMargin = clamp01(margin / cfg.marginFull);
    const u = uConf * uMargin;
    let holdMs =
      u >= 0.5
        ? cfg.baseHoldMs + (cfg.minHoldMs - cfg.baseHoldMs) * (2 * u - 1)
        : cfg.maxHoldMs + (cfg.baseHoldMs - cfg.maxHoldMs) * (2 * u);
    holdMs *= 1 + cfg.qualityHoldGain * (1 - quality);
    if (teacherState === "agree") holdMs *= cfg.teacherAgreeHoldScale;
    holdMs = clamp(holdMs, cfg.minHoldMs, cfg.maxHoldMs);
    diag.holdMs = holdMs;

    const anchor = Math.max(
      this.candidateSince,
      cfg.requireEvidence && evidenceSince !== null ? evidenceSince : -Infinity,
      this.cooldownUntil,
      this.gateFailedAt,
    );

    // Ask the teacher (off the hot path) once the sign is a real contender.
    if (this.teacher && this.teacher.available && result.status === "recognized" && result.classId === candidate) {
      void this.teacher.request({
        modelId: result.modelId,
        segmentId: segment.segmentId,
        frames: [...this.teacherFrames],
        student: result,
      });
      if (teacherState === "none" && this.teacher.isPending(segment.segmentId)) diag.teacher = "pending";
    }

    if (inCooldown) return out("cooldown", 0, "cooldown", null, diag);

    const progress = holdMs <= 0 ? 1 : (now - anchor) / holdMs;
    const recognizedNow =
      result.status === "recognized" && result.classId === candidate && result.label !== null && result.score !== null;
    if (progress < 1 || this.framesInSegment < cfg.minFrames || !recognizedNow) {
      return out("holding", progress, progress < 1 ? undefined : "awaiting_recognized_frame", null, diag);
    }

    /* 9. Commit exactly once. */
    const commit: CommitEvent = {
      classId: candidate,
      label: result.label as string,
      modelId: result.modelId,
      signLanguage: result.signLanguage as SignLanguage,
      timestamp: now,
    };
    if (evidenceSince !== null) {
      this.latencies.push(now - evidenceSince);
      if (this.latencies.length > MAX_LATENCY_SAMPLES) this.latencies.shift();
    }
    this.cooldownUntil = now + cfg.cooldownMs;
    this.lastCommitClassId = candidate;
    if (cfg.repeatWhileHeld) this.candidateSince = now;
    else this.committedInSegment.add(candidate);
    return out("committed", 1, undefined, commit, diag);
  }

  /** classId of the most recent commit (debug). */
  getLastCommitClassId(): string | null {
    return this.lastCommitClassId;
  }
}

/** Scores for every label this result mentions. Ignores frames with no model output. */
function observedScores(result: RecognitionResult): Map<string, { label: string; score: number }> {
  const map = new Map<string, { label: string; score: number }>();
  if (result.status === "no_hands" || result.status === "unsupported") return map;
  for (const c of result.candidates) {
    if (typeof c.classId === "string" && Number.isFinite(c.score) && !map.has(c.classId)) {
      map.set(c.classId, { label: c.label, score: clamp01(c.score) });
    }
  }
  if (result.status === "recognized" && result.classId !== null && result.label !== null && result.score !== null) {
    if (!map.has(result.classId) || map.get(result.classId)!.score < result.score) {
      map.set(result.classId, { label: result.label, score: clamp01(result.score) });
    }
  }
  return map;
}

function topOf(scores: Map<string, { label: string; score: number }>): string | null {
  let best: string | null = null;
  let bestScore = -Infinity;
  for (const [classId, s] of scores) {
    if (s.score > bestScore) {
      best = classId;
      bestScore = s.score;
    }
  }
  return best;
}
