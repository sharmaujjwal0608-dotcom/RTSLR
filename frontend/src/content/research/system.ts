/**
 * Descriptions of the running system for the R&D page: pipeline stages, model
 * kinds and feature layouts. Record text is English (the source language of
 * the project documentation).
 *
 * Sources, transcribed by hand; update this file when they change:
 *  - docs/ARCHITECTURE.md and docs/MODEL_CONTRACTS.md (fixed contracts)
 *  - frontend/src/features/tracking/*, frontend/src/features/recognition/*,
 *    frontend/src/features/language/transcript.ts (module header comments)
 *  - docs/RESEARCH_NOTES.md (limitations with reference ids)
 *
 * Every statement about what a model can do must agree with
 * docs/frontend-transformation/ISL_MODEL_STATUS.md.
 */

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

export type PipelineStageId =
  | "camera"
  | "landmarker"
  | "tracking"
  | "features"
  | "model"
  | "stabiliser"
  | "transcript";

export type PipelineStage = {
  id: PipelineStageId;
  inputs: string[];
  outputs: string[];
  /** Paths relative to the repository root. */
  modules: string[];
  limitations: string[];
};

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: "camera",
    inputs: ["A press on \"Start camera\". The camera never starts on its own.", "A video-only stream from getUserMedia (no audio)."],
    outputs: ["Live video frames in a <video> element. Frames stay in the browser; nothing is recorded or uploaded."],
    modules: ["frontend/src/features/tracking/camera.ts"],
    limitations: [
      "Needs camera permission. The camera stops when the tab is hidden and does not restart itself.",
      "Lighting, framing, distance and camera quality are outside the system's control and their effect has not been measured.",
      "No frame rate has been measured on any device (planned: EXP-005).",
    ],
  },
  {
    id: "landmarker",
    inputs: ["One video frame per animation frame."],
    outputs: [
      "Up to two hands, each with 21 landmarks: x and y normalised to the image, z as depth relative to that hand's wrist.",
      "A Left/Right handedness label with a score for each hand.",
      "Only while a model that reads movement is selected: body pose landmarks (shoulders, arms and hips) from a second model.",
    ],
    modules: [
      "frontend/src/features/tracking/landmarker.ts",
      "frontend/src/features/tracking/pose.ts",
      "frontend/public/mediapipe/wasm (runtime, served from the same origin)",
    ],
    limitations: [
      "How reliably both hands are found when they touch or overlap, as two-handed ISL letters require, has not been measured by RTSLR (planned: EXP-001). One published ISL system lost 4.3% of its images to failed detection (ref-kulkarni-2026-isl-rf).",
      "The handedness label flips on a mirrored image, so it is informational only and never used to order features.",
      "Detection runs on the main thread by default. A Web Worker path exists; it is experimental, off by default, and falls back to the main thread if it fails.",
      "The hand and pose model files are Google's unchanged MediaPipe models, served by the site itself. NEXT_PUBLIC_HAND_MODEL_URL can point the hand model elsewhere.",
      "Body pose is tracked only for the models that read movement. Facial expression and mouth movement, which carry meaning in ISL, are not read by any model.",
    ],
  },
  {
    id: "tracking",
    inputs: ["Raw detections, which MediaPipe returns in an order that can swap between frames."],
    outputs: [
      "A HandFrame: 0, 1 or 2 tracked hands in stable slots (0 and 1) with One Euro filtered landmarks, in the unmirrored camera frame.",
    ],
    modules: ["frontend/src/features/tracking/association.ts", "frontend/src/features/tracking/smoothing.ts"],
    limitations: [
      "The smoothing defaults have not been tuned against real camera footage.",
      "Slots are matched by nearest wrist position and are not tied to left or right. Behaviour when hands cross quickly has not been measured.",
      "A slot is held for a few missed frames (default 5) and then released; a longer occlusion starts a new hand identity.",
    ],
  },
  {
    id: "features",
    inputs: ["A HandFrame with its image width and height."],
    outputs: [
      "One 63-D vector per tracked hand.",
      "One 156-D coordinated vector, only when exactly two hands are tracked.",
      "A motion summary per hand (wrist path, speed, still or moving).",
    ],
    modules: ["frontend/src/features/tracking/features.ts", "frontend/src/types/recognition.ts (schema rtslr-features-1)"],
    limitations: [
      "If the hands cross so that their wrists swap sides, hands A and B swap and the 156-D vector changes.",
      "No mirroring by handedness in version 1: a left-dominant signer produces a mirrored configuration.",
      "Depth (z) is the least reliable coordinate and is relative to each hand's own wrist.",
      "These vectors describe one frame. The models that read movement do not use them: they take a short window of raw hand and body landmarks instead.",
      "No recorded experiment compares this layout with another (planned: EXP-004).",
    ],
  },
  {
    id: "model",
    inputs: [
      "For the models that read a still pose: the features of one frame.",
      "For the models that read movement: the raw hand and body landmarks of the last frames.",
    ],
    outputs: [
      "A RecognitionResult: status (recognized, uncertain, unsupported or no_hands), a label, a classifier score and the best alternatives.",
    ],
    modules: ["frontend/src/features/recognition/registry.ts", "frontend/src/features/recognition/models/"],
    limitations: [
      "No model is validated. Everything that can run is listed under \"Model explorer\".",
      "Every score shipped today is a classifier score, not a probability, and must not be read as accuracy.",
      "A model answers \"unsupported\" when it cannot classify the input, for example two hands shown to a one-hand model.",
    ],
  },
  {
    id: "stabiliser",
    inputs: ["The stream of per-frame results."],
    outputs: [
      "A stabilised state (majority label and hold progress).",
      "Exactly one CommitEvent each time a sign is held long enough.",
    ],
    modules: ["frontend/src/features/recognition/stabilizer.ts"],
    limitations: [
      "Majority vote over the last 8 recognised frames, then a hold timer (default 1.2 s, adjustable 0.5 to 2.5 s), then a 1 s cooldown. These are untuned defaults, not measured optima. The models that read movement are run with a 0.5 s hold.",
      "The hold adds delay by design: a sign shown briefly is not committed.",
      "It works on held poses and on one finished word at a time. The letters-and-words models decide that a word has ended when the hands are lowered; nothing finds where signs begin and end in continuous signing.",
    ],
  },
  {
    id: "transcript",
    inputs: ["CommitEvents, plus anything the user types."],
    outputs: ["A list of tokens with their origin (recognition or manual), shown as text and available for speech and export."],
    modules: ["frontend/src/features/language/transcript.ts"],
    limitations: [
      "The transcript is a record of recognised labels. It is not a translation: nothing is reordered, inflected or corrected.",
      "ISL grammar, facial expression and use of space are not represented.",
      "Not suitable for medical, legal, emergency or other high-stakes communication.",
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Models                                                              */
/* ------------------------------------------------------------------ */

export type ModelKindId =
  | "experimental_isl_bundled"
  | "legacy_asl_prototype"
  | "experimental_isl_user_trained"
  | "simulator"
  | "validated_isl";
export type ModelInputId = "single_hand_static" | "single_or_dual_static" | "sequence" | "synthetic_frames";

/** One key per record. Several records share a kind, so the page takes its headings and element ids from the key. */
export type ModelRecordKey =
  | "isl_unified_a"
  | "isl_unified_trial"
  | "own_signs"
  | "legacy_asl"
  | "simulator"
  | "validated_isl";

export type ModelRecord = {
  key: ModelRecordKey;
  kind: ModelKindId;
  /** False for the empty "validated ISL" slot. */
  exists: boolean;
  name: string;
  /** Registry id and version; null where the registry has none. */
  id: string | null;
  version: string | null;
  signLanguage: "ISL" | "ASL" | null;
  input: ModelInputId | null;
  /** Null when the entry produces no score of its own. */
  scoreType: "classifier_score" | null;
  validated: false;
  description: string;
  limitations: string[];
  /** Only for the empty slot: what must exist before it can be filled. */
  requires: string[];
  module: string;
};

/**
 * Mirrors the static `ModelInfo` of every model registered in
 * `frontend/src/features/recognition/registry.ts`: UNIFIED_INFO and UNIFIED_TRIAL_INFO
 * (models/unified/index.ts), ISL_USER_INFO
 * (models/islUserTemplates.ts), LEGACY_ASL_INFO (models/legacyAsl.ts) and
 * VALIDATED_ISL_PLACEHOLDER_INFO (models/validatedIsl.ts). The registry is not
 * imported here because it pulls the classifiers and the browser sample store
 * into the page bundle; `system.test.ts` checks that this mirror still matches
 * it, word for word. Name, sign language, description and limitations are
 * therefore copied, never reworded here: change them in the model's own file.
 * The simulator is a frame source (features/tracking/simulator.ts), not a
 * registered model, so it has no id or version.
 */
export const MODEL_RECORDS: ModelRecord[] = [
  {
    key: "isl_unified_a",
    kind: "experimental_isl_bundled",
    exists: true,
    name: "ISL letters + words (unified, Stage A)",
    id: "rtslr-isl-unified-stage-a",
    version: "0.1.0",
    signLanguage: "ISL",
    input: "sequence",
    scoreType: "classifier_score",
    validated: false,
    description:
      "One model that reads fingerspelled letters (hold each about half a second) and 52 ISL word signs (sign the word, then lower your hands). Trained only on data that allows commercial use.",
    limitations: [
      "Stage A, not validated. Letters were learned from photos only, so the movement of J is not learned yet. On two people it never saw, 32 of 50 letter photos were right.",
      "Vowels are weak when signed by touching the fingers of an open palm (4 of 10 right on those two people); it learned that form from only four people.",
      "Words: 52 signs from the INCLUDE dataset. Tested on recording sessions it never saw, but INCLUDE does not say who signed each video, so unseen-signer accuracy is not known. Some words have only a few training videos.",
      "Lower your hands (out of view or to your lap) after each word: that is how the model knows the word has ended.",
      "Keep your head, shoulders and both hands in view.",
    ],
    requires: [],
    module: "frontend/src/features/recognition/models/unified/index.ts",
  },
  {
    key: "isl_unified_trial",
    kind: "experimental_isl_bundled",
    exists: true,
    name: "ISL letters + words (unified, 139-word trial)",
    id: "rtslr-isl-unified-trial-112",
    version: "0.4.0",
    signLanguage: "ISL",
    input: "sequence",
    scoreType: "classifier_score",
    validated: false,
    description:
      "A trial with 139 ISL word signs and the fingerspelled letters. Sign the word, then lower your hands. Trained on data that allows commercial use, and on four videos used with permission.",
    limitations: [
      "A trial, not validated. It was read on two people it never saw: 91.5% of 2,272 clips of its 109 ISL-Connect words were right.",
      "It is weaker than Stage A on Stage A's own words (sitting: 87% against 91%) and on photos of letters (73% against 76%).",
      "Letters: it also learned from the alphabet videos of two people, and to read a one-handed letter while the other hand rests in view. It reads those two people's way of signing best. With the hand shapes of this site's own letter drawings it still does not write A, D, O, T and X.",
      "26 of its words were added from two videos of one person, and 15 of them it knows from that person alone. They may fail when you sign the word in another way.",
      "It sees hands and arms, not the face. So it cannot tell \"How are you?\" from \"I'm fine\", and it does not read a nod as yes.",
      "Some words, such as mother, father, sister and baby, seem to be signed in more than one way. It may know only one of them.",
      "It often mixes up eat and food, good evening and good night, and thank you and school.",
      "Lower your hands (out of view or to your lap) after each word: that is how the model knows the word has ended.",
      "Keep your head, shoulders and both hands in view.",
    ],
    requires: [],
    module: "frontend/src/features/recognition/models/unified/index.ts",
  },
  {
    key: "legacy_asl",
    kind: "legacy_asl_prototype",
    exists: true,
    name: "Legacy ASL fingerspelling prototype (rules)",
    id: "rtslr-legacy-asl-rules",
    version: "1.0.2",
    signLanguage: "ASL",
    input: "single_hand_static",
    scoreType: "classifier_score",
    validated: false,
    description:
      "Hand-tuned geometric rules for the one-handed American Sign Language alphabet, ported from the original prototype. It is not Indian Sign Language and has not been evaluated on any dataset.",
    limitations: [
      "American Sign Language letters only. It does not recognise Indian Sign Language.",
      "Never evaluated: no accuracy figure exists for these rules.",
      "The score is a sum of rule weights, not a probability.",
      "One hand only. When two hands are visible only the raised hand is classified.",
      "J and Z need movement. The fingertip-trail heuristics for them are weak and often fire on ordinary hand movement.",
      "Closed-fist letters (A, E, M, N, S, T) and the pairs U/V/R and I/J/Y are frequently confused. A closed fist can even score highest as P, because the downward-finger rule fires on curled fingertips.",
      "Thresholds were tuned by eye for an upright hand facing the camera; rotation, distance and camera angle change the result.",
    ],
    requires: [],
    module: "frontend/src/features/recognition/models/legacyAsl.ts",
  },
  {
    key: "own_signs",
    kind: "experimental_isl_user_trained",
    exists: true,
    name: "Your own signs",
    id: "rtslr-isl-user-templates",
    version: "1.0.0",
    signLanguage: "ASL",
    input: "single_or_dual_static",
    scoreType: "classifier_score",
    validated: false,
    description:
      "Matches the current hand pose against samples you recorded in this browser (k-nearest neighbours, cosine similarity). Two-hand signs are matched as one coordinated two-hand pose. It is an experiment trained on your own samples, not a validated recogniser.",
    limitations: [
      "Not validated: no accuracy figure exists for this model.",
      "It recognises only the signs you recorded, as you made them, in similar framing. It will not generalise to other signers.",
      "Whether a recorded sign is correct depends entirely on the person who recorded it; the app cannot check that.",
      "Static poses only. Signs that depend on movement, facial expression or body position cannot be represented.",
      "The score is a nearest-neighbour similarity score, not a probability.",
      "If two hands cross so that their wrists swap sides, the two-hand vector changes and the sign may not match.",
      "The rejection thresholds are untuned defaults; unknown poses can still be matched to a recorded sign.",
    ],
    requires: [],
    module: "frontend/src/features/recognition/models/islUserTemplates.ts",
  },
  {
    key: "simulator",
    kind: "simulator",
    exists: true,
    name: "Simulator",
    id: null,
    version: null,
    signLanguage: null,
    input: "synthetic_frames",
    scoreType: null,
    validated: false,
    description:
      "A demonstration source of synthetic hand frames that stands in for the camera. It is not a recogniser: the selected model classifies the synthetic frames, and they are always delivered marked as simulator output.",
    limitations: [
      "The poses are the hand-drawn shapes the legacy prototype used for its ASL A-Z rules. They are not Indian Sign Language.",
      "The poses are not derived from any signer and must not be presented as recognition of real signing.",
      "It says nothing about how the pipeline behaves on a real camera, real hands or real lighting.",
    ],
    requires: [],
    module: "frontend/src/features/tracking/simulator.ts",
  },
  {
    key: "validated_isl",
    kind: "validated_isl",
    exists: false,
    name: "Validated ISL model (not available)",
    id: "rtslr-isl-static",
    version: null,
    signLanguage: "ISL",
    input: "single_or_dual_static",
    scoreType: null,
    validated: false,
    description: "No validated ISL model is available.",
    limitations: [
      "This model does not exist yet. Nothing is recognised until a trained and evaluated model file is published.",
    ],
    requires: [
      "A sign inventory reviewed by a fluent ISL signer and checked against the ISLRTC dictionary (roadmap rm-03).",
      "Landmark data collected with informed consent from several signers, each sample carrying an anonymous signer id (rm-04).",
      "A trained model exported as an rtslr-model-1 file whose evaluation field is filled in. A file with evaluation: null is treated as unvalidated.",
      "A documented, signer-aware evaluation: accuracy on signers never seen in training, with the number of signers, the protocol and the coverage stated (EXP-002, EXP-003).",
      "Review by fluent ISL signers before any public accuracy claim (rm-12).",
    ],
    module: "frontend/src/features/recognition/models/validatedIsl.ts",
  },
];

/* ------------------------------------------------------------------ */
/* Feature layouts (docs/MODEL_CONTRACTS.md sections 1 to 3)           */
/* ------------------------------------------------------------------ */

export type FeatureBlock = {
  /** Inclusive index range in the vector. */
  from: number;
  to: number;
  content: string;
  /** Groups blocks in the strip diagram. */
  group: "hand" | "handB" | "relation";
};

export const SINGLE_HAND_DIM = 63;
export const DUAL_HAND_DIM = 156;
export const FEATURE_SCHEMA = "rtslr-features-1";

export const SINGLE_HAND_LAYOUT: FeatureBlock[] = [
  { from: 0, to: 2, content: "Wrist (landmark 0). Always 0, 0, 0 because the wrist is the origin.", group: "hand" },
  { from: 3, to: 14, content: "Thumb, landmarks 1 to 4 (x, y, z each)", group: "hand" },
  { from: 15, to: 26, content: "Index finger, landmarks 5 to 8", group: "hand" },
  { from: 27, to: 38, content: "Middle finger, landmarks 9 to 12", group: "hand" },
  { from: 39, to: 50, content: "Ring finger, landmarks 13 to 16", group: "hand" },
  { from: 51, to: 62, content: "Little finger, landmarks 17 to 20", group: "hand" },
];

export const DUAL_HAND_LAYOUT: FeatureBlock[] = [
  { from: 0, to: 62, content: "Single-hand vector of hand A (the hand whose wrist has the smaller x in the unmirrored frame)", group: "hand" },
  { from: 63, to: 125, content: "Single-hand vector of hand B", group: "handB" },
  { from: 126, to: 128, content: "Wrist offset: (wrist B − wrist A) / s", group: "relation" },
  { from: 129, to: 129, content: "Wrist distance: ‖wrist B − wrist A‖ / s", group: "relation" },
  { from: 130, to: 154, content: "5 × 5 fingertip distances ‖tip A(i) − tip B(j)‖ / s, row by row over the fingers of A", group: "relation" },
  { from: 155, to: 155, content: "Cosine of the angle between the two palm normals", group: "relation" },
];

export const FEATURE_FORMULAS = {
  aspect: "x′ = x · (width / height),  y′ = y,  z′ = z · (width / height)",
  palm: "palm = max(‖p9 − p0‖, 0.0001)",
  single: "v[3i … 3i+2] = (p(i) − p0) / palm,  i = 0 … 20",
  scale: "s = mean of the two palm lengths",
  normal: "palm normal = normalize((p5 − p0) × (p17 − p0))",
};
