/** Test-only builders for the decision engine. */
import type { RecognitionResult } from "@/types/recognition";
import { makeFeatures } from "../../recognition/__tests__/testUtils";
import type { PipelineFrame } from "../contracts";

export const FRAME_MS = 33;

/** A model result: candidates given as [classId, score], highest first. Recognised when top ≥ floor. */
export function result(t: number, candidates: [string, number][], floor = 0.3): RecognitionResult {
  const sorted = [...candidates].sort((a, b) => b[1] - a[1]);
  const best = sorted[0];
  const ok = !!best && best[1] >= floor;
  return {
    modelId: "fake-model",
    modelVersion: "0",
    signLanguage: "ISL",
    classId: ok ? best[0] : null,
    label: ok ? best[0].toUpperCase() : null,
    status: ok ? "recognized" : "uncertain",
    score: best ? best[1] : null,
    scoreType: "classifier_score",
    timestamp: t,
    handsUsed: 1,
    candidates: sorted.map(([classId, score]) => ({ classId, label: classId.toUpperCase(), score })),
  };
}

export function noHands(t: number): RecognitionResult {
  return { ...result(t, []), status: "no_hands", classId: null, label: null, score: null, scoreType: null, candidates: [] };
}

export type FrameOptions = {
  segmentId?: number;
  /** Evidence-ready time for the segment, or null. */
  evidenceSince?: number | null;
  quality?: number;
  heldOver?: boolean;
};

export function pframe(t: number, options: FrameOptions = {}): PipelineFrame {
  const evidenceSince = options.evidenceSince === undefined ? null : options.evidenceSince;
  const ready = evidenceSince !== null && t >= evidenceSince;
  return {
    timestamp: t,
    features: makeFeatures(1, { timestamp: t }),
    extras: {},
    spatial: null,
    kinematics: [],
    occlusion: { handsOverlap: false, handsIoU: 0, handNearFace: false, heldOver: options.heldOver ?? false },
    segment: {
      phase: ready ? "holding" : "settling",
      phaseMs: 0,
      evidenceReady: ready,
      evidenceSince: ready ? evidenceSince : null,
      segmentId: options.segmentId ?? 1,
      motionEnergy: ready ? 0 : 0.3,
    },
    quality: options.quality ?? 1,
  };
}
