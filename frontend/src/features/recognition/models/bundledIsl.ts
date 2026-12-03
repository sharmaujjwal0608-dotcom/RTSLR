import { DUAL_FEATURE_DIM, SINGLE_FEATURE_DIM, type FrameFeatures, type ModelInfo, type RecognitionResult, type SignModel } from "../../../types/recognition";
import weights from "./twoHandIslWeights.json";
import oneHandWeights from "./oneHandIslWeights.json";

export const BUNDLED_ISL_MODEL_ID = "rtslr-isl-two-hand";

export const BUNDLED_ISL_INFO: ModelInfo = {
  id: BUNDLED_ISL_MODEL_ID,
  version: "1.3.0",
  name: "ISL alphabet",
  kind: "experimental_isl_bundled",
  signLanguage: "ISL",
  input: "single_or_dual_static",
  scoreType: "classifier_score",
  validated: false,
  classes: [
    ...weights.labels.map((label) => ({ classId: label, label, hands: 2 as const, motion: "static" as const })),
    ...oneHandWeights.labels.map((label) => ({ classId: label, label, hands: 1 as const, motion: "static" as const })),
  ],
  description: "Recognises supported ISL alphabet poses with one hand or both hands together.",
  limitations: ["Experimental. Evaluated on held-out dataset images. Support for moving signs and unseen signers has yet to be established."],
};

export class BundledIslModel implements SignModel {
  readonly info = BUNDLED_ISL_INFO;

  async load() {}
  reset() {}
  dispose() {}

  predict(features: FrameFeatures): RecognitionResult {
    const handsUsed = features.handCount;
    const base: RecognitionResult = {
      modelId: this.info.id, modelVersion: this.info.version, signLanguage: "ISL",
      classId: null, label: null, timestamp: features.timestamp, handsUsed,
      status: handsUsed === 0 ? "no_hands" : "unsupported",
      score: null, scoreType: null, candidates: [],
      reason: handsUsed === 0 ? undefined : "Keep the full sign in view.",
    };
    const vector = handsUsed === 2 ? features.dual : features.perHand[0]?.vector;
    const dimensions = handsUsed === 2 ? DUAL_FEATURE_DIM : SINGLE_FEATURE_DIM;
    if (!handsUsed || !vector || vector.length !== dimensions || !vector.every(Number.isFinite)) return base;
    const activeWeights = handsUsed === 2 ? weights : oneHandWeights;

    let values = Array.from(vector, (value, i) => (value - activeWeights.mean[i]) / activeWeights.scale[i]);
    for (const [i, layer] of activeWeights.layers.entries()) {
      values = layer.weights.map((row, j) => {
        const sum = row.reduce((total, weight, k) => total + weight * values[k], layer.bias[j]);
        return i < activeWeights.layers.length - 1 ? Math.max(0, sum) : sum;
      });
    }
    const max = Math.max(...values);
    const exponentials = values.map((value) => Math.exp(value - max));
    const total = exponentials.reduce((sum, value) => sum + value, 0);
    const candidates = activeWeights.labels.map((label, i) => ({ classId: label, label, score: exponentials[i] / total }))
      .sort((a, b) => b.score - a.score).slice(0, 3);
    const best = candidates[0];
    const confident = best.score >= 0.75 && best.score - candidates[1].score >= 0.2;
    return {
      ...base, candidates, score: best.score, scoreType: "classifier_score",
      status: confident ? "recognized" : "uncertain",
      classId: confident ? best.classId : null,
      label: confident ? best.label : null,
      reason: confident ? undefined : "The model is unsure. Hold the full sign clearly in view.",
    };
  }
}
