/**
 * Model registry: what the app can run, what each thing honestly is, and
 * which one is selected by default.
 *
 * Default selection:
 *   1. the validated ISL model, when available;
 *   2. otherwise Stage A of the unified model (letters and words), which is trained only on data that allows
 *      commercial use (owner decision H-04, 2026-12-26).
 * The model trained from a person's own samples is offered separately.
 */

import type { ModelInfo, ModelKind, SignModel } from "../../types/recognition";
import { ISL_USER_INFO, ISL_USER_MODEL_ID, IslUserTemplatesModel, type KnnOptions } from "./models/islUserTemplates";
import { LEGACY_ASL_INFO, LEGACY_ASL_MODEL_ID, LegacyAslModel } from "./models/legacyAsl";
import {
  NO_VALIDATED_ISL_MODEL,
  VALIDATED_ISL_MODEL_ID,
  VALIDATED_ISL_PLACEHOLDER_INFO,
  ValidatedIslModel,
  probeValidatedIslModel,
  type ValidatedIslDeps,
  type ValidatedIslProbe,
} from "./models/validatedIsl";
import { getSampleStore, type SampleStore } from "./sampleStore";
import { UNIFIED_INFO, UNIFIED_MODEL_ID, UnifiedModel } from "./models/unified";

export const MODEL_IDS = {
  unified: UNIFIED_MODEL_ID,
  validatedIsl: VALIDATED_ISL_MODEL_ID,
  islUser: ISL_USER_MODEL_ID,
  legacyAsl: LEGACY_ASL_MODEL_ID,
} as const;

export type RegisteredModelId = (typeof MODEL_IDS)[keyof typeof MODEL_IDS];

/**
 * Short, honest badge text for each kind of model (English). The interface
 * should show the badge for the active model at all times and may translate it
 * by `kind`.
 */
export const MODEL_KIND_LABELS: Readonly<Record<ModelKind, string>> = {
  validated_isl: "Validated ISL model",
  experimental_isl_bundled: "Experimental ISL alphabet",
  experimental_isl_user_trained: "Experimental — trained from your own samples, not validated",
  legacy_asl_prototype: "Legacy ASL prototype — not ISL, not validated",
  simulator: "Simulator — synthetic data, not recognition",
};

export type ModelAvailability = "available" | "not_available";

export type RegistryEntry = {
  id: RegisteredModelId;
  /** Static description. For the live class list use the loaded model's `info`. */
  info: ModelInfo;
  kindLabel: string;
  availability: ModelAvailability;
  /** Set when availability is "not_available". */
  unavailableReason: string | null;
  /** True for exactly one entry: the one `selectDefaultModelId` returns. */
  isDefault: boolean;
};

export function isRegisteredModelId(id: string): id is RegisteredModelId {
  return Object.values(MODEL_IDS).some((modelId) => modelId === id);
}

/**
 * Pure default-selection rule.
 * @param validatedIslAvailable result of `probeValidatedIslModel().available` (false today).
 */
export function selectDefaultModelId(validatedIslAvailable: boolean): RegisteredModelId {
  return validatedIslAvailable ? MODEL_IDS.validatedIsl : MODEL_IDS.unified;
}

/**
 * Every model the app knows, in display order: the letters-and-words model, the person's own samples, the ASL rules
 * that only the simulator uses, and last the slot for a validated model. The owner had the second word model, the
 * letters-only model and the research model removed on 2026-12-27 (H-17). Pass the probe result when you have it;
 * without it the validated ISL model is listed as not available, which is the truth until a model file is published.
 */
export function listModels(probe?: ValidatedIslProbe | null): RegistryEntry[] {
  const validatedAvailable = probe?.available === true;
  const defaultId = selectDefaultModelId(validatedAvailable);
  const entries: Omit<RegistryEntry, "isDefault" | "kindLabel">[] = [
    { id: MODEL_IDS.unified, info: UNIFIED_INFO, availability: "available", unavailableReason: null },
    { id: MODEL_IDS.islUser, info: ISL_USER_INFO, availability: "available", unavailableReason: null },
    { id: MODEL_IDS.legacyAsl, info: LEGACY_ASL_INFO, availability: "available", unavailableReason: null },
    {
      id: MODEL_IDS.validatedIsl,
      info: VALIDATED_ISL_PLACEHOLDER_INFO,
      availability: validatedAvailable ? "available" : "not_available",
      unavailableReason: validatedAvailable ? null : (probe?.message ?? NO_VALIDATED_ISL_MODEL),
    },
  ];
  return entries.map((entry) => ({
    ...entry,
    kindLabel: MODEL_KIND_LABELS[entry.info.kind],
    isDefault: entry.id === defaultId,
  }));
}

export type ModelFactoryDeps = {
  /** Sample store for the experimental ISL model. Defaults to the shared store. */
  store?: SampleStore;
  knn?: Partial<KnnOptions>;
  validatedIsl?: ValidatedIslDeps;
};

/**
 * What a person can choose: not the simulator's ASL rules, and not a model that does not exist yet.
 */
export function choosableModels(models: readonly RegistryEntry[]): RegistryEntry[] {
  return models.filter((model) => model.availability === "available" && model.id !== MODEL_IDS.legacyAsl);
}

/**
 * Creates an unloaded model. Call `load()` before `predict()`.
 * Creating the validated ISL model always succeeds; its `load()` rejects with
 * ModelLoadError ("not_found") while no model file exists.
 */
export function createModel(id: string, deps: ModelFactoryDeps = {}): SignModel {
  switch (id) {
    case MODEL_IDS.unified:
      return new UnifiedModel();
    case MODEL_IDS.validatedIsl:
      return new ValidatedIslModel(deps.validatedIsl);
    case MODEL_IDS.islUser:
      return new IslUserTemplatesModel({ ...deps.knn, store: deps.store ?? getSampleStore() });
    case MODEL_IDS.legacyAsl:
      return new LegacyAslModel();
    default:
      throw new Error(`Unknown model id "${id}"`);
  }
}

export type DefaultModelResolution = {
  modelId: RegisteredModelId;
  probe: ValidatedIslProbe;
  models: RegistryEntry[];
};

/** Probes for a validated model file and applies the default-selection rule. Never throws. */
export async function resolveDefaultModel(deps: ValidatedIslDeps = {}): Promise<DefaultModelResolution> {
  const probe = await probeValidatedIslModel(deps);
  return { modelId: selectDefaultModelId(probe.available), probe, models: listModels(probe) };
}

export { probeValidatedIslModel, NO_VALIDATED_ISL_MODEL };
export type { ValidatedIslProbe };
