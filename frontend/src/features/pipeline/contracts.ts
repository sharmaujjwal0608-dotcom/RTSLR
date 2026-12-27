/**
 * Shared contracts for the v2 recognition pipeline (see docs/pipeline/README.md).
 *
 *   Camera → Frame quality → Holistic landmarks → Spatial → Temporal → Fusion → Segmentation
 *          → Fast student inference → Async teacher verification → Decision engine → Output
 *
 * Rules every stage follows:
 * - The legacy pipeline (TrackingEngine → SignModel.predict → Stabilizer) stays intact and is the fallback.
 * - Existing model inputs never change: models still receive the same `FrameFeatures` (incl. `frame.raw`).
 *   New signals travel next to them in `PipelineFrame`, never inside the model input.
 * - Nothing here trains or modifies weights. Nothing leaves the browser.
 */
import type {
  CommitEvent,
  FrameFeatures,
  Landmark,
  RecognitionResult,
  StabilizedState,
} from "@/types/recognition";

/* ------------------------------------------------------------------ */
/* 1. Frame quality (Agent 2)                                          */
/* ------------------------------------------------------------------ */

export type FrameQuality = {
  /** Mean luma 0..1. */
  brightness: number;
  /** Luma standard deviation 0..1. */
  contrast: number;
  /** Variance-of-Laplacian sharpness, normalised so ~1 is a sharp webcam frame. */
  sharpness: number;
  /** Overall 0..1 (1 = good). */
  score: number;
  /** Human-readable problems, e.g. "too_dark", "blurry". */
  issues: FrameQualityIssue[];
};
export type FrameQualityIssue = "too_dark" | "too_bright" | "low_contrast" | "blurry";

/* ------------------------------------------------------------------ */
/* 2. Holistic landmarks (Agent 2)                                     */
/* ------------------------------------------------------------------ */

/** Upper-body pose points (MediaPipe pose indices) in image coordinates 0..1. */
export type UpperBody = {
  nose: Landmark | null;
  leftShoulder: Landmark | null;
  rightShoulder: Landmark | null;
  leftElbow: Landmark | null;
  rightElbow: Landmark | null;
  leftWrist: Landmark | null;
  rightWrist: Landmark | null;
  leftHip: Landmark | null;
  rightHip: Landmark | null;
  /** Per-point visibility 0..1, same keys. */
  visibility: Partial<Record<Exclude<keyof UpperBody, "visibility">, number>>;
};

export type FaceRegions = {
  /** Landmark subsets in image coordinates 0..1 (FaceLandmarker 478-point mesh indices). */
  leftEye: Landmark[];
  rightEye: Landmark[];
  leftEyebrow: Landmark[];
  rightEyebrow: Landmark[];
  lips: Landmark[];
  /** Head orientation in degrees (yaw: + = turned to camera's right; pitch: + = down; roll: + = clockwise). */
  head: { yaw: number; pitch: number; roll: number } | null;
  /** 0..1 openness estimates (non-manual markers for future models). */
  eyeOpenness: { left: number; right: number };
  mouthOpenness: number;
  /** Eyebrow raise relative to eye, normalised by face height. */
  browRaise: number;
};

export type HolisticFrame = {
  timestamp: number;
  /** Same hands as FrameFeatures.frame (smoothed, slot-associated). */
  hands: FrameFeatures["frame"]["hands"];
  body: UpperBody | null;
  face: FaceRegions | null;
};

/**
 * Optional extra detector the TrackingEngine runs on each camera frame after hands (Agent 5 wires these in,
 * Agent 2 implements them). Must never throw out of `process`; return null when unavailable.
 */
export interface FrameAugmenter<T = unknown> {
  readonly name: "quality" | "face" | (string & {});
  /** Lazy model loading; resolves false if unavailable (never rejects). */
  init(): Promise<boolean>;
  /** Run at most every `everyMs` (0 = every frame). Result is attached to FrameExtras[name]. */
  readonly everyMs: number;
  process(video: HTMLVideoElement, timestamp: number): T | null;
  dispose(): void;
}

/** What augmenters attached to a frame. Delivered beside FrameFeatures, not inside it. */
export type FrameExtras = {
  quality?: FrameQuality | null;
  face?: FaceRegions | null;
  /** Per-stage timings in ms for this frame (Agent 5). */
  timings?: StageTimings;
};

export type StageTimings = {
  capture?: number;
  hands?: number;
  pose?: number;
  face?: number;
  quality?: number;
  features?: number;
  listeners?: number;
  total?: number;
};

/* ------------------------------------------------------------------ */
/* 3–5. Spatial, temporal, fusion, segmentation (Agent 3)               */
/* ------------------------------------------------------------------ */

export type HandOrientation = {
  /** Unit palm normal in body-normalised space. */
  palmNormal: [number, number, number];
  /** Degrees. */
  yaw: number;
  pitch: number;
  roll: number;
  /** True when the palm faces the camera. */
  palmFacingCamera: boolean;
};

export type HandKinematics = {
  slot: 0 | 1;
  /** Wrist velocity in shoulder-widths per second (image plane). */
  velocity: [number, number];
  speed: number;
  acceleration: number;
  /** Mean fingertip speed relative to the wrist (finger articulation), shoulder-widths/s. */
  fingerSpeed: number;
};

export type OcclusionState = {
  /** The two hands' boxes overlap (IoU > 0). */
  handsOverlap: boolean;
  handsIoU: number;
  /** A hand is near or over the face. */
  handNearFace: boolean;
  /** A hand was held over from an earlier frame rather than detected now. */
  heldOver: boolean;
};

export type SpatialFrame = {
  timestamp: number;
  /** Body-centred scale: shoulder width in image units (fallback: palm size). */
  scale: number;
  /** Hands in body-normalised coordinates (origin mid-shoulder, unit = shoulder width), by slot. */
  normalizedHands: { slot: 0 | 1; landmarks: [number, number, number][] }[];
  orientation: { slot: 0 | 1; value: HandOrientation }[];
};

export type SegmentPhase = "idle" | "moving" | "settling" | "holding" | "dynamic";

export type SegmentState = {
  phase: SegmentPhase;
  /** ms the current phase has lasted. */
  phaseMs: number;
  /** Rising edge: enough sign evidence has accumulated to decide (start of the ≤200 ms latency budget). */
  evidenceReady: boolean;
  /** Time evidence became ready for the current segment, or null. */
  evidenceSince: number | null;
  /** Increments each time a new sign segment begins (hands moved to a new sign). */
  segmentId: number;
  /** 0..1 motion energy (smoothed). */
  motionEnergy: number;
};

/** Everything the decision engine may use besides the model's own result. */
export type PipelineFrame = {
  timestamp: number;
  features: FrameFeatures;
  extras: FrameExtras;
  spatial: SpatialFrame | null;
  kinematics: HandKinematics[];
  occlusion: OcclusionState;
  segment: SegmentState;
  /** Quality score 0..1 carried from extras (1 if unknown). */
  quality: number;
};

/* ------------------------------------------------------------------ */
/* 6–9. Student, teacher, decision (Agent 4)                            */
/* ------------------------------------------------------------------ */

/** A window of evidence the teacher can verify. `frames` are the model's own inputs (unchanged). */
export type EvidenceWindow = {
  modelId: string;
  segmentId: number;
  frames: FrameFeatures[];
  student: RecognitionResult;
};

export type TeacherVerdict = {
  /** Teacher's label (same classId space as the student) or null for "not a known sign". */
  classId: string | null;
  score: number;
  /** ms from request to verdict. */
  latencyMs: number;
};

/**
 * Slower, more accurate verifier. Runs asynchronously and must never block the student path.
 * No compatible teacher ships today: `NullTeacher` (Agent 4) is used, which never fabricates verdicts.
 */
export interface TeacherVerifier {
  readonly id: string;
  /** False when no teacher is available; the decision engine then relies on the student alone. */
  readonly available: boolean;
  verify(window: EvidenceWindow, signal: AbortSignal): Promise<TeacherVerdict | null>;
  dispose(): void;
}

export type DecisionOutput = {
  state: StabilizedState;
  commit: CommitEvent | null;
  /** Why the latest frame was not committed (for diagnostics), e.g. "unknown_sign", "duplicate". */
  reason?: string;
};

/** Drop-in alternative to `Stabilizer.update` driven by the richer PipelineFrame. */
export interface Decider {
  update(result: RecognitionResult, frame: PipelineFrame): DecisionOutput;
  reset(): void;
}
