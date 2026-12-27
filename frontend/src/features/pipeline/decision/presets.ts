import type { DecisionConfig } from "./decisionEngine";

/**
 * Decision settings for the ISL fingerspelling student, chosen on the replay benchmark (signer_00/01 only,
 * docs/pipeline/bench/v2-fingerspelling.md). Continuous fingerspelling rarely holds still (median letter ≈ 0.23 s),
 * so confident, consistent model output counts as evidence (requireEvidence false) and holds are short.
 * Duplicate prevention (one commit per label per segment) keeps a held letter from repeating.
 * The Studio's minimum-score slider still sets `minScore`.
 */
export const FINGERSPELLING_DECISION_PRESET: Partial<DecisionConfig> = {
  requireEvidence: false,
  baseHoldMs: 150,
  minHoldMs: 0,
  maxHoldMs: 300,
  minFrames: 2,
  cooldownMs: 0,
  agreementWindow: 3,
  maxFlips: 3,
  marginMin: 0.05,
  minAgreement: 0.34,
  emaAlpha: 0.7,
};
