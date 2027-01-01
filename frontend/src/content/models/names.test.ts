import { expect, it } from "vitest";
import { MODEL_IDS, UNIFIED_TRIAL_WORDS, UNIFIED_WORDS } from "@/features/recognition";
import { MODEL_KEYS, MODEL_WORD_COUNTS } from "./names";

it("names every registered model, with the real number of words", () => {
  expect(Object.keys(MODEL_KEYS).sort()).toEqual(Object.values(MODEL_IDS).sort());
  expect(MODEL_KEYS[MODEL_IDS.unified]).toBe("stageA");
  expect(MODEL_KEYS[MODEL_IDS.unifiedTrial]).toBe("trial");
  expect(MODEL_KEYS[MODEL_IDS.islUser]).toBe("own");
  expect(MODEL_KEYS[MODEL_IDS.legacyAsl]).toBe("asl");
  expect(MODEL_WORD_COUNTS).toEqual({ stageA: Object.keys(UNIFIED_WORDS).length, trial: Object.keys(UNIFIED_TRIAL_WORDS).length });
});
